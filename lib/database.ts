import { supabase } from "./supabase-client"
import { toast } from "sonner"
import {
  CENTER_PROFILE_EMAIL_PREFIX,
  DENTAL_CENTER_ROLE,
  isDentalCenterAccount,
  parseCenterProfile,
  serializeCenterProfile,
} from "./dental-center"
import { normalizeOrderSource, type OrderSource, type OrderSourceFilter } from "./order-source"
import { hashPassword, verifyPassword } from "./password"
import { isValidPhoneDigits, normalizePhone } from "./phone"
import { PROMOTER_NOTIFICATION_TYPES } from "./promoter-visits"

/* =======================
   Types
======================= */

export type OrderStatus = "draft" | "pending" | "printed" | "deleted"
export type AdminPermission = "full" | "orders_only"
export type UserRole = "admin" | "sales_rep" | "medical_rep_manager" | typeof DENTAL_CENTER_ROLE

export interface User {
  id: string
  username: string
  full_name: string
  role: UserRole
  is_active: boolean
  admin_permission?: string
  password?: string
  security_question?: string
  security_answer?: string
  phone?: string
  email?: string | null
  created_at?: string
}

export interface OrderLineItem {
  productId: string
  name: string
  code?: string
  unit?: string
  quantity: number
  price?: number
  variantLabel?: string
  variantCode?: string
  mixedQuantities?: { label: string; code?: string; quantity: number }[]
}

export interface Order {
  id: string
  sales_rep_id: string
  customer_id?: string
  customer_name: string
  order_source?: OrderSource | string | null
  status: OrderStatus
  total: number
  total_price?: number | null
  items?: OrderLineItem[] | string | null
  notes?: string | null
  text_order?: string
  images?: string[]
  created_at: string
  last_edited_at?: string | null
  last_edited_by?: string | null
}

export interface OrderItem {
  id: string
  order_id: string
  product_name: string
  quantity: number
  price: number
}

export interface Notification {
  id?: string
  user_id?: string | null
  message: string
  type: "order_submitted" | "order_printed" | "system" | "broadcast"
  is_read: boolean
  created_at?: string
  related_order_id?: string | null
}

export interface NotificationReadDiagnostic {
  notificationId: string
  sessionUserId: string
  affectedCount: number | null
  dataLength: number
  returnedRows: Array<{ id: string; user_id: string | null; is_read: boolean }>
  error: { message: string; code?: string; details?: string; hint?: string } | null
}

export interface ProductGroup {
  id: string
  name: string
  description?: string
  image?: string | null
  display_order?: number
  sort_order?: number
  is_active?: boolean
  created_at?: string
}

export interface Product {
  id: string
  group_id: string
  name: string
  code?: string
  price: number
  description?: string
  unit?: string
  image_url?: string | null
  display_order?: number
  sort_order?: number
  is_active?: boolean
  created_at?: string
}

export interface Customer {
  id: string
  sales_rep_id: string
  name: string
  phone?: string
  address?: string
  created_at?: string
}

export interface BroadcastMessage {
  id: string
  admin_id: string
  message: string
  type: "motivation" | "warning" | "info"
  is_active: boolean
  created_at: string
}

export interface YearlyTarget {
  id: string
  sales_rep_id: string
  year: number
  yearly_target: number
  remaining_amount: number
  created_at?: string
  updated_at?: string
}

export interface TargetDeduction {
  id: string
  sales_rep_id: string
  year: number
  month: string | number
  deduction_amount: number
  notes?: string
  created_at?: string
}

export interface Advance {
  id: string
  user_id: string
  amount: number
  monthly_deduction: number
  total_paid: number
  remaining_amount: number
  status: "active" | "completed" | "cancelled"
  notes?: string
  created_at?: string
  updated_at?: string
}

export interface AdvancePayment {
  id: string
  advance_id: string
  amount: number
  payment_date: string
  notes?: string
  created_at?: string
}

export interface BankTransfer {
  id: string
  sales_rep_id: string
  sales_rep_name?: string
  customer_id: string
  customer_name: string
  bank_name: string
  transfer_number: string
  amount: number
  transfer_date: string
  transfer_image_url?: string
  transfer_image_size?: number
  status: "pending" | "approved" | "rejected"
  notes?: string
  created_at: string
  updated_at: string
}

export interface Bank {
  id: string
  name: string
  created_at?: string
}

function formatTransferAmount(amount: number): string {
  const value = Number.isFinite(amount) ? amount : 0
  return `${value.toLocaleString("en-US", { maximumFractionDigits: 2 })} د.ع`
}

/* =======================
   Database class
======================= */

class Database {
  private defaultDataInitialized = false

  /* ---------- Authentication ---------- */
  async login(identifier: string, password: string): Promise<User | null> {
    try {
      const trimmed = identifier.trim()
      if (!trimmed) return null

      const columns = "id, username, full_name, role, is_active, admin_permission, password, phone, email"

      const { data: byUsername } = await supabase
        .from("users")
        .select(columns)
        .eq("username", trimmed)
        .maybeSingle()

      let account: any = byUsername

      if (!account) {
        const digits = normalizePhone(trimmed)
        if (digits.length >= 4) {
          const { data: byPhone } = await supabase
            .from("users")
            .select(columns)
            .or(`username.eq.${digits},phone.eq.${digits}`)
            .limit(1)
            .maybeSingle()
          account = byPhone
        }
      }

      if (!account || !(await verifyPassword(password, account.password))) {
        return null
      }

      const { password: _storedPassword, ...safeUser } = account
      return safeUser as User
    } catch (err: any) {
      return null
    }
  }

  async ensureDefaultAdmin(): Promise<void> {
    try {
      const { data } = await supabase.from("users").select("id").eq("role", "admin").limit(1)

      if (!data || data.length === 0) {
        await supabase.from("users").insert({
          id: "admin-default",
          username: "admin",
          full_name: "Administrator",
          password: "admin123",
          role: "admin",
          is_active: true,
          admin_permission: "full",
        })
      }
    } catch (error) {
      console.error("[v0] Error ensuring default admin:", error)
    }
  }

  async initializeDefaultData(): Promise<void> {
    if (this.defaultDataInitialized) {
      return
    }
    this.defaultDataInitialized = true

    try {
      await this.ensureDefaultAdmin()
    } catch (error) {
      console.error("[v0] Error initializing default data:", error)
    }
  }

  /* ---------- Users ---------- */
  async getUsers(): Promise<User[]> {
    const { data } = await supabase
      .from("users")
      .select("id, username, full_name, role, is_active, admin_permission, phone, email, created_at")
    return data || []
  }

  async getUserById(userId: string): Promise<User | null> {
    const { data, error } = await supabase
      .from("users")
      .select("id, username, full_name, role, is_active, admin_permission, phone, email, created_at")
      .eq("id", userId)
      .maybeSingle()

    // Network and request failures must surface so callers keep the cached
    // session instead of treating a failed lookup as a deleted account.
    if (error) throw error
    return (data as User | null) ?? null
  }

  async getSalesReps(): Promise<Pick<User, "id" | "full_name" | "phone">[]> {
    const { data } = await supabase
      .from("users")
      .select("id, full_name, phone, role, email")
      .eq("role", "sales_rep")
      .eq("is_active", true)
    return (data || [])
      .filter((user: { role?: string; email?: string | null }) => !isDentalCenterAccount(user))
      .map((user: { id: string; full_name: string; phone?: string }) => ({
        id: user.id,
        full_name: user.full_name,
        phone: user.phone,
      }))
  }

  async addUser(user: Partial<User>): Promise<User> {
    const { data } = await supabase
      .from("users")
      .insert(user)
      .select("id, username, full_name, role, is_active, admin_permission, phone")
      .single()
    return data as User
  }

  async updateUser(userId: string, updates: Partial<User>): Promise<User> {
    const { data } = await supabase
      .from("users")
      .update(updates)
      .eq("id", userId)
      .select("id, username, full_name, role, is_active, admin_permission, phone")
      .single()
    return data as User
  }

  async deleteUser(userId: string): Promise<void> {
    await supabase.from("users").delete().eq("id", userId)
  }

  /* ---------- Dental centers ---------- */
  async registerDentalCenter(input: {
    centerName: string
    doctorName: string
    phone: string
    location?: string
    address: string
    password: string
  }): Promise<User> {
    const centerName = input.centerName.trim()
    const doctorName = input.doctorName.trim()
    const address = input.address.trim()
    const password = input.password.trim()
    const digits = normalizePhone(input.phone)

    if (!centerName || !doctorName || !address || !password) {
      throw new Error("الرجاء إكمال جميع الحقول المطلوبة")
    }
    if (!isValidPhoneDigits(digits)) {
      throw new Error("الرجاء إدخال رقم هاتف صحيح")
    }
    if (password.length < 6) {
      throw new Error("كلمة المرور يجب أن تكون 6 أحرف على الأقل")
    }

    const { data: existing } = await supabase
      .from("users")
      .select("id")
      .or(`username.eq.${digits},phone.eq.${digits}`)
      .limit(1)

    if (existing && existing.length > 0) {
      throw new Error("رقم الهاتف مسجل مسبقاً")
    }

    const hashedPassword = await hashPassword(password)

    const { data, error } = await supabase
      .from("users")
      .insert({
        username: digits,
        full_name: centerName,
        // users.role_check only accepts admin/sales_rep; center identity rides in email profile
        role: "sales_rep",
        phone: digits,
        password: hashedPassword,
        email: serializeCenterProfile({
          doctorName,
          location: input.location || "",
          address,
        }),
        is_active: true,
      })
      .select("id, username, full_name, role, is_active, admin_permission, phone, email, created_at")
      .single()

    if (error) {
      console.error("[v0] Error registering dental center:", error)
      if ((error as any).code === "23505") {
        throw new Error("رقم الهاتف مسجل مسبقاً")
      }
      throw new Error("تعذر إنشاء حساب المركز. حاول مرة أخرى")
    }

    return data as User
  }

  async getDentalCenters(): Promise<User[]> {
    const { data, error } = await supabase
      .from("users")
      .select("id, username, full_name, role, is_active, phone, email, created_at")
      .eq("role", "sales_rep")
      .like("email", `${CENTER_PROFILE_EMAIL_PREFIX}%`)
      .order("created_at", { ascending: false })

    if (error) {
      console.error("[v0] Error fetching dental centers:", error)
      return []
    }
    return (data as User[]) || []
  }

  async setDentalCenterActive(centerId: string, isActive: boolean): Promise<boolean> {
    const { error } = await supabase
      .from("users")
      .update({ is_active: isActive })
      .eq("id", centerId)
      .eq("role", "sales_rep")
      .like("email", `${CENTER_PROFILE_EMAIL_PREFIX}%`)

    if (error) {
      console.error("[v0] Error updating dental center status:", error)
      return false
    }
    return true
  }

  async updateDentalCenter(
    centerId: string,
    input: {
      centerName: string
      doctorName: string
      phone: string
      location?: string
      address: string
    },
  ): Promise<User> {
    const centerName = input.centerName.trim()
    const doctorName = input.doctorName.trim()
    const address = input.address.trim()
    const location = (input.location || "").trim()
    const digits = normalizePhone(input.phone)

    if (!centerName || !doctorName || !address) {
      throw new Error("الرجاء إكمال جميع الحقول المطلوبة")
    }
    if (!isValidPhoneDigits(digits)) {
      throw new Error("الرجاء إدخال رقم هاتف صحيح")
    }

    const { data: existing, error: existingError } = await supabase
      .from("users")
      .select("id")
      .or(`username.eq.${digits},phone.eq.${digits}`)
      .neq("id", centerId)
      .limit(1)

    if (existingError) {
      console.error("[v0] Error checking dental center phone:", existingError)
      throw new Error("تعذر تحديث بيانات المركز")
    }
    if (existing && existing.length > 0) {
      throw new Error("رقم الهاتف مسجل مسبقاً")
    }

    const { data, error } = await supabase
      .from("users")
      .update({
        full_name: centerName,
        username: digits,
        phone: digits,
        email: serializeCenterProfile({ doctorName, location, address }),
      })
      .eq("id", centerId)
      .eq("role", "sales_rep")
      .like("email", `${CENTER_PROFILE_EMAIL_PREFIX}%`)
      .select("id, username, full_name, role, is_active, phone, email, created_at")
      .maybeSingle()

    if (error) {
      console.error("[v0] Error updating dental center:", error)
      if ((error as any).code === "23505") {
        throw new Error("رقم الهاتف مسجل مسبقاً")
      }
      throw new Error("تعذر تحديث بيانات المركز")
    }
    if (!data) {
      throw new Error("تعذر العثور على حساب المركز")
    }

    const { error: customerError } = await supabase
      .from("customers")
      .update({ name: centerName, phone: digits, address })
      .eq("sales_rep_id", centerId)
    if (customerError) {
      console.error("[v0] Error syncing dental center customer stub:", customerError)
    }

    return data as User
  }

  async resetDentalCenterPassword(centerId: string, newPassword: string): Promise<void> {
    const password = newPassword.trim()
    if (password.length < 6) {
      throw new Error("كلمة المرور يجب أن تكون 6 أحرف على الأقل")
    }

    const hashedPassword = await hashPassword(password)
    const { data, error } = await supabase
      .from("users")
      .update({ password: hashedPassword })
      .eq("id", centerId)
      .eq("role", "sales_rep")
      .like("email", `${CENTER_PROFILE_EMAIL_PREFIX}%`)
      .select("id")
      .maybeSingle()

    if (error) {
      console.error("[v0] Error resetting dental center password:", error)
      throw new Error("تعذر إعادة تعيين كلمة المرور")
    }
    if (!data) {
      throw new Error("تعذر العثور على حساب المركز")
    }
  }

  async getDentalCenterOrderIds(centerId: string): Promise<string[]> {
    const { data, error } = await supabase.from("orders").select("id").eq("sales_rep_id", centerId)

    if (error) {
      console.error("[v0] Error fetching dental center orders:", error)
      throw new Error("تعذر قراءة طلبيات المركز")
    }
    return (data || []).map((row: { id: string }) => row.id)
  }

  async deleteDentalCenter(centerId: string): Promise<{ deletedOrders: number }> {
    const { data: center, error: centerError } = await supabase
      .from("users")
      .select("id")
      .eq("id", centerId)
      .eq("role", "sales_rep")
      .like("email", `${CENTER_PROFILE_EMAIL_PREFIX}%`)
      .maybeSingle()

    if (centerError) {
      console.error("[v0] Error verifying dental center before delete:", centerError)
      throw new Error("تعذر حذف المركز نهائياً")
    }
    if (!center) {
      throw new Error("تعذر العثور على حساب المركز")
    }

    const orderIds = await this.getDentalCenterOrderIds(centerId)

    // Orders keep a foreign key to the center account, so they must go first.
    if (orderIds.length > 0) {
      const { error: itemsError } = await supabase.from("order_items").delete().in("order_id", orderIds)
      if (itemsError) {
        console.error("[v0] Error deleting dental center order items:", itemsError)
      }

      const { error: ordersError } = await supabase.from("orders").delete().in("id", orderIds)
      if (ordersError) {
        console.error("[v0] Error deleting dental center orders:", ordersError)
        throw new Error("تعذر حذف طلبيات المركز المرتبطة")
      }
    }

    const { error: notificationError } = await supabase.from("notifications").delete().eq("user_id", centerId)
    if (notificationError) {
      console.error("[v0] Error deleting dental center notifications:", notificationError)
    }

    const { error: customerError } = await supabase.from("customers").delete().eq("sales_rep_id", centerId)
    if (customerError) {
      console.error("[v0] Error deleting dental center customer stub:", customerError)
      throw new Error("تعذر حذف بيانات المركز المرتبطة")
    }

    const { data: deleted, error: deleteError } = await supabase
      .from("users")
      .delete()
      .eq("id", centerId)
      .eq("role", "sales_rep")
      .like("email", `${CENTER_PROFILE_EMAIL_PREFIX}%`)
      .select("id")
      .maybeSingle()

    if (deleteError) {
      console.error("[v0] Error permanently deleting dental center:", deleteError)
      throw new Error("تعذر حذف المركز نهائياً")
    }
    if (!deleted) {
      throw new Error("تعذر العثور على حساب المركز")
    }

    return { deletedOrders: orderIds.length }
  }

  /* ---------- Sales reps ---------- */

  private async getManagedSalesRep(
    repId: string,
  ): Promise<Pick<User, "id" | "username" | "full_name" | "phone" | "role" | "email"> | null> {
    const { data, error } = await supabase
      .from("users")
      .select("id, username, full_name, phone, role, email")
      .eq("id", repId)
      .eq("role", "sales_rep")
      .maybeSingle()

    if (error) {
      console.error("[v0] Error loading sales rep:", error)
      throw new Error("تعذر قراءة بيانات المندوب")
    }
    if (!data || isDentalCenterAccount(data)) return null
    return data
  }

  async setSalesRepActive(repId: string, isActive: boolean): Promise<boolean> {
    const rep = await this.getManagedSalesRep(repId)
    if (!rep) return false

    const { error } = await supabase
      .from("users")
      .update({ is_active: isActive })
      .eq("id", repId)
      .eq("role", "sales_rep")

    if (error) {
      console.error("[v0] Error updating sales rep status:", error)
      return false
    }
    return true
  }

  async updateSalesRep(
    repId: string,
    input: { fullName: string; username: string; phone?: string },
  ): Promise<User> {
    const fullName = input.fullName.trim()
    const username = input.username.trim()
    const rawPhone = (input.phone || "").trim()
    const digits = rawPhone ? normalizePhone(rawPhone) : ""

    if (!fullName || !username) {
      throw new Error("الرجاء إكمال جميع الحقول المطلوبة")
    }
    if (rawPhone && !isValidPhoneDigits(digits)) {
      throw new Error("الرجاء إدخال رقم هاتف صحيح")
    }

    const rep = await this.getManagedSalesRep(repId)
    if (!rep) {
      throw new Error("تعذر العثور على حساب المندوب")
    }

    const { data: usernameMatch, error: usernameError } = await supabase
      .from("users")
      .select("id")
      .eq("username", username)
      .neq("id", repId)
      .limit(1)

    if (usernameError) {
      console.error("[v0] Error checking sales rep username:", usernameError)
      throw new Error("تعذر تحديث بيانات المندوب")
    }
    if (usernameMatch && usernameMatch.length > 0) {
      throw new Error("اسم الدخول مسجل مسبقاً")
    }

    if (digits) {
      const { data: phoneMatch, error: phoneError } = await supabase
        .from("users")
        .select("id")
        .eq("phone", digits)
        .neq("id", repId)
        .limit(1)

      if (phoneError) {
        console.error("[v0] Error checking sales rep phone:", phoneError)
        throw new Error("تعذر تحديث بيانات المندوب")
      }
      if (phoneMatch && phoneMatch.length > 0) {
        throw new Error("رقم الهاتف مسجل مسبقاً")
      }
    }

    const { data, error } = await supabase
      .from("users")
      .update({
        full_name: fullName,
        username,
        phone: digits || null,
      })
      .eq("id", repId)
      .eq("role", "sales_rep")
      .select("id, username, full_name, role, is_active, admin_permission, phone, created_at")
      .maybeSingle()

    if (error) {
      console.error("[v0] Error updating sales rep:", error)
      if ((error as any).code === "23505") {
        throw new Error("اسم الدخول أو رقم الهاتف مسجل مسبقاً")
      }
      throw new Error("تعذر تحديث بيانات المندوب")
    }
    if (!data) {
      throw new Error("تعذر العثور على حساب المندوب")
    }

    return data as User
  }

  async resetSalesRepPassword(repId: string, newPassword: string): Promise<void> {
    const password = newPassword.trim()
    if (password.length < 6) {
      throw new Error("كلمة المرور يجب أن تكون 6 أحرف على الأقل")
    }

    const rep = await this.getManagedSalesRep(repId)
    if (!rep) {
      throw new Error("تعذر العثور على حساب المندوب")
    }

    const hashedPassword = await hashPassword(password)
    const { data, error } = await supabase
      .from("users")
      .update({ password: hashedPassword })
      .eq("id", repId)
      .eq("role", "sales_rep")
      .select("id")
      .maybeSingle()

    if (error) {
      console.error("[v0] Error resetting sales rep password:", error)
      throw new Error("تعذر إعادة تعيين كلمة المرور")
    }
    if (!data) {
      throw new Error("تعذر العثور على حساب المندوب")
    }
  }

  async getSalesRepDeleteSummary(repId: string): Promise<{ orders: number; customers: number }> {
    const [ordersResult, customersResult] = await Promise.all([
      supabase.from("orders").select("id", { count: "exact", head: true }).eq("sales_rep_id", repId),
      supabase.from("customers").select("id", { count: "exact", head: true }).eq("sales_rep_id", repId),
    ])

    if (ordersResult.error || customersResult.error) {
      console.error("[v0] Error loading sales rep delete summary:", ordersResult.error, customersResult.error)
      throw new Error("تعذر قراءة بيانات المندوب")
    }

    return {
      orders: ordersResult.count ?? 0,
      customers: customersResult.count ?? 0,
    }
  }

  async deleteSalesRep(repId: string): Promise<{ deletedOrders: number }> {
    const rep = await this.getManagedSalesRep(repId)
    if (!rep) {
      throw new Error("تعذر العثور على حساب المندوب")
    }

    const { data: orderRows, error: ordersReadError } = await supabase
      .from("orders")
      .select("id")
      .eq("sales_rep_id", repId)

    if (ordersReadError) {
      console.error("[v0] Error fetching sales rep orders:", ordersReadError)
      throw new Error("تعذر قراءة طلبيات المندوب")
    }

    const orderIds = (orderRows || []).map((row: { id: string }) => row.id)

    if (orderIds.length > 0) {
      const { error: itemsError } = await supabase.from("order_items").delete().in("order_id", orderIds)
      if (itemsError) {
        console.error("[v0] Error deleting sales rep order items:", itemsError)
      }

      const { error: ordersError } = await supabase.from("orders").delete().in("id", orderIds)
      if (ordersError) {
        console.error("[v0] Error deleting sales rep orders:", ordersError)
        throw new Error("تعذر حذف طلبيات المندوب المرتبطة")
      }
    }

    const { error: notificationError } = await supabase.from("notifications").delete().eq("user_id", repId)
    if (notificationError) {
      console.error("[v0] Error deleting sales rep notifications:", notificationError)
    }

    const { error: customerError } = await supabase.from("customers").delete().eq("sales_rep_id", repId)
    if (customerError) {
      console.error("[v0] Error deleting sales rep customers:", customerError)
      throw new Error("تعذر حذف عملاء المندوب المرتبطين")
    }

    const relatedCleanup = [
      supabase.from("advances").delete().eq("user_id", repId),
      supabase.from("yearly_targets").delete().eq("sales_rep_id", repId),
      supabase.from("target_deductions").delete().eq("sales_rep_id", repId),
      supabase.from("bank_transfers").delete().eq("sales_rep_id", repId),
    ]
    const cleanupResults = await Promise.all(relatedCleanup)
    cleanupResults.forEach((result) => {
      if (result.error) {
        console.error("[v0] Error deleting sales rep related data:", result.error)
      }
    })

    const { data: deleted, error: deleteError } = await supabase
      .from("users")
      .delete()
      .eq("id", repId)
      .eq("role", "sales_rep")
      .select("id")
      .maybeSingle()

    if (deleteError) {
      console.error("[v0] Error permanently deleting sales rep:", deleteError)
      throw new Error("تعذر حذف المندوب نهائياً")
    }
    if (!deleted) {
      throw new Error("تعذر العثور على حساب المندوب")
    }

    return { deletedOrders: orderIds.length }
  }

  async getActiveAdminIds(): Promise<string[]> {
    const { data, error } = await supabase
      .from("users")
      .select("id")
      .eq("role", "admin")
      .eq("is_active", true)

    if (error) {
      console.error("[v0] Error fetching admins:", error)
      return []
    }
    return (data || []).map((row: { id: string }) => row.id)
  }

  /**
   * Orders require a customers row through orders_customer_id_fkey. Centers use
   * a single private stub customer row tied to their own account.
   */
  async ensureCenterCustomer(
    center: Pick<User, "id" | "full_name" | "phone" | "email">,
  ): Promise<string> {
    const { data: existing, error: existingError } = await supabase
      .from("customers")
      .select("id")
      .eq("sales_rep_id", center.id)
      .limit(1)
      .maybeSingle()

    if (existingError) {
      console.error("[v0] Error reading center customer stub:", existingError)
      throw new Error("تعذر تجهيز حساب المركز للطلبية")
    }
    if (existing?.id) return existing.id as string

    const profile = parseCenterProfile(center.email)
    const { data, error } = await supabase
      .from("customers")
      .insert({
        sales_rep_id: center.id,
        name: center.full_name || "مركز أسنان",
        phone: center.phone || "",
        address: profile.address || "",
      })
      .select("id")
      .single()

    if (error || !data?.id) {
      console.error("[v0] Error creating center customer stub:", error)
      throw new Error("تعذر تجهيز حساب المركز للطلبية")
    }
    return data.id as string
  }

  async notifyAdminsForCenterOrder(orderId: string, centerName: string): Promise<void> {
    const adminIds = await this.getActiveAdminIds()
    await Promise.all(
      adminIds.map((adminId) =>
        this.addNotification({
          user_id: adminId,
          message: `طلبية جديدة من ${centerName}`,
          type: "order_submitted",
          is_read: false,
          related_order_id: orderId,
        }),
      ),
    )
  }

  private async notifyActiveAdmins(
    message: string,
    type: Notification["type"],
    relatedOrderId?: string,
  ): Promise<void> {
    try {
      const adminIds = await this.getActiveAdminIds()
      await Promise.all(
        adminIds.map((adminId) =>
          this.addNotification({
            user_id: adminId,
            message,
            type,
            is_read: false,
            related_order_id: relatedOrderId ?? null,
          }),
        ),
      )
    } catch (error) {
      console.error("[v0] Error notifying active admins:", error)
    }
  }

  /* ---------- Order source ---------- */
  private orderSourceColumnSupported: boolean | null = null

  private async supportsOrderSourceColumn(): Promise<boolean> {
    if (this.orderSourceColumnSupported !== null) return this.orderSourceColumnSupported
    const { error } = await supabase.from("orders").select("order_source").limit(1)
    // 42703 means the source column has not been added yet; older data still works via account ownership.
    this.orderSourceColumnSupported = !error || error.code !== "42703"
    return this.orderSourceColumnSupported
  }

  private async withOrderSourceColumn(columns: string): Promise<string> {
    return (await this.supportsOrderSourceColumn()) ? `${columns}, order_source` : columns
  }

  /* ---------- Order edit tracking ---------- */
  private orderEditColumnsSupported: boolean | null = null

  private async supportsOrderEditColumns(): Promise<boolean> {
    if (this.orderEditColumnsSupported !== null) return this.orderEditColumnsSupported
    const { error } = await supabase.from("orders").select("last_edited_at, last_edited_by").limit(1)
    // 42703 means the edit-tracking migration has not been applied yet; editing and locking still work through status.
    this.orderEditColumnsSupported = !error || error.code !== "42703"
    return this.orderEditColumnsSupported
  }

  private async withOrderEditColumns(columns: string): Promise<string> {
    return (await this.supportsOrderEditColumns()) ? `${columns}, last_edited_at, last_edited_by` : columns
  }

  async getDentalCenterAccountIds(): Promise<string[]> {
    const { data, error } = await supabase.from("users").select("id, role, email")
    if (error) {
      console.error("[v0] Error fetching dental center accounts:", error)
      return []
    }
    return (data || [])
      .filter((account: { role?: string | null; email?: string | null }) => isDentalCenterAccount(account))
      .map((account: { id: string }) => account.id)
  }

  private applyOrderSourceFilter(query: any, source: OrderSourceFilter, centerIds: string[]): any | null {
    if (source === "all") return query
    if (source === "dental_center") {
      if (centerIds.length === 0) return null
      return query.in("sales_rep_id", centerIds)
    }
    if (centerIds.length === 0) return query
    return query.not("sales_rep_id", "in", `(${centerIds.join(",")})`)
  }

  /* ---------- Orders ---------- */
  async getSalesRepPerformanceRows(): Promise<Array<{ sales_rep_id: string; status: string; total: number | null; total_price: number | null }>> {
    const { data, error } = await supabase
      .from("orders")
      .select("sales_rep_id, status, total, total_price")
      .order("created_at", { ascending: false })
      .limit(1000)

    if (error) throw error
    return data || []
  }

  async getOrders(options?: {
    status?: OrderStatus | OrderStatus[]
    limit?: number
    offset?: number
    salesRepId?: string
    source?: OrderSourceFilter
  }): Promise<Order[]> {
    const columns = await this.withOrderSourceColumn(
      "id, sales_rep_id, customer_id, customer_name, status, total, text_order, images, created_at",
    )
    let query: any = supabase
      .from("orders")
      .select(columns)
      .order("created_at", { ascending: false })

    if (options?.status) {
      if (Array.isArray(options.status)) {
        query = query.in("status", options.status)
      } else {
        query = query.eq("status", options.status)
      }
    }

    if (options?.salesRepId) {
      query = query.eq("sales_rep_id", options.salesRepId)
    }

    if (options?.source && options.source !== "all") {
      const centerIds = await this.getDentalCenterAccountIds()
      query = this.applyOrderSourceFilter(query, options.source, centerIds)
      if (!query) return []
    }

    if (options?.limit) {
      query = query.limit(options.limit)
    }

    if (options?.offset) {
      query = query.range(options.offset, options.offset + (options.limit || 50) - 1)
    }

    const { data } = await query
    return data || []
  }

  async getOrdersCount(status?: OrderStatus | OrderStatus[]): Promise<number> {
    let query = supabase.from("orders").select("id", { count: "exact", head: true })

    if (status) {
      if (Array.isArray(status)) {
        query = query.in("status", status)
      } else {
        query = query.eq("status", status)
      }
    }

    const { count } = await query
    return count || 0
  }

  // Server-side paginated orders for admin - fetches only what's needed
  async getOrdersPaginated(options: {
    status: OrderStatus[]
    page: number
    pageSize: number
    salesRepId?: string
    source?: OrderSourceFilter
  }): Promise<{ orders: Order[]; totalCount: number }> {
    const { status, page, pageSize, salesRepId, source = "all" } = options
    const offset = (page - 1) * pageSize
    const centerIds = source === "all" ? [] : await this.getDentalCenterAccountIds()
    const columns = await this.withOrderSourceColumn("id, sales_rep_id, customer_name, status, total, created_at")

    // Build count query
    let countQuery: any = supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .in("status", status)

    if (salesRepId) {
      countQuery = countQuery.eq("sales_rep_id", salesRepId)
    }

    countQuery = this.applyOrderSourceFilter(countQuery, source, centerIds)
    if (!countQuery) return { orders: [], totalCount: 0 }

    // Build data query - only select needed fields, no images for list view
    let dataQuery: any = supabase
      .from("orders")
      .select(columns)
      .in("status", status)
      .order("created_at", { ascending: false })
      .range(offset, offset + pageSize - 1)

    if (salesRepId) {
      dataQuery = dataQuery.eq("sales_rep_id", salesRepId)
    }

    dataQuery = this.applyOrderSourceFilter(dataQuery, source, centerIds)
    if (!dataQuery) return { orders: [], totalCount: 0 }

    const [countResult, dataResult] = await Promise.all([countQuery, dataQuery])

    return {
      orders: dataResult.data || [],
      totalCount: countResult.count || 0,
    }
  }

  // Get order details with images - only when viewing a specific order
  async getOrderWithDetails(orderId: string): Promise<Order | null> {
    const columns = await this.withOrderEditColumns(
      await this.withOrderSourceColumn(
        "id, sales_rep_id, customer_name, status, total, text_order, images, created_at",
      ),
    )
    const { data } = await supabase
      .from("orders")
      .select(columns)
      .eq("id", orderId)
      .single()

    return data as Order | null
  }

  // Server-side paginated orders for a sales rep or dental center - scoped to their own source
  async getSalesRepOrdersPaginated(options: {
    salesRepId: string
    page: number
    pageSize: number
    source?: OrderSource
    statusFilter?: "active" | "printed"
  }): Promise<{ orders: Order[]; totalCount: number }> {
    const { salesRepId, page, pageSize, source, statusFilter } = options
    const offset = (page - 1) * pageSize

    const centerIds = source ? await this.getDentalCenterAccountIds() : []
    const isCenterAccount = centerIds.includes(salesRepId)
    if (source === "dental_center" && !isCenterAccount) return { orders: [], totalCount: 0 }
    if (source === "rep" && isCenterAccount) return { orders: [], totalCount: 0 }

    const columns = await this.withOrderEditColumns(
      await this.withOrderSourceColumn(
        "id, sales_rep_id, customer_name, status, total, total_price, items, notes, text_order, images, created_at",
      ),
    )

    const scopeQuery = (query: any) => {
      query = query.eq("sales_rep_id", salesRepId).neq("status", "deleted")
      if (source === "dental_center") {
        query = query.in("sales_rep_id", centerIds)
      } else if (source === "rep" && centerIds.length > 0) {
        query = query.not("sales_rep_id", "in", `(${centerIds.join(",")})`)
      }
      if (statusFilter === "printed") {
        query = query.eq("status", "printed")
      } else if (statusFilter === "active") {
        query = query.neq("status", "printed")
      }
      return query
    }

    // Count query
    const countQuery = scopeQuery(
      supabase.from("orders").select("id", { count: "exact", head: true }),
    )

    // Data query - only essential fields for list view
    const dataQuery = scopeQuery(
      supabase
        .from("orders")
        .select(columns)
        .order("created_at", { ascending: false })
        .range(offset, offset + pageSize - 1),
    )

    const [countResult, dataResult] = await Promise.all([countQuery, dataQuery])

    return {
      orders: dataResult.data || [],
      totalCount: countResult.count || 0,
    }
  }

  async addOrder(order: Partial<Order>): Promise<Order> {
    const centerIds = await this.getDentalCenterAccountIds()
    const resolvedSource: OrderSource =
      normalizeOrderSource(order.order_source) ??
      (order.sales_rep_id && centerIds.includes(order.sales_rep_id) ? "dental_center" : "rep")
    const payload: Partial<Order> = { ...order, order_source: resolvedSource }
    if (!(await this.supportsOrderSourceColumn())) {
      delete payload.order_source
    }

    const columns = await this.withOrderSourceColumn(
      "id, sales_rep_id, customer_id, customer_name, status, total, total_price, items, notes, text_order, images, created_at",
    )
    const { data, error } = await supabase
      .from("orders")
      .insert(payload)
      .select(columns)
      .single()

    if (error) {
      console.error("[v0] Error adding order:", error)
      throw new Error(error.message || "add order failed")
    }
    return data as Order
  }

  async updateOrder(orderId: string, updates: Partial<Order>): Promise<boolean> {
    await supabase.from("orders").update(updates).eq("id", orderId)
    return true
  }

  async updateOrderStatus(orderId: string, status: OrderStatus): Promise<boolean> {
    await supabase.from("orders").update({ status }).eq("id", orderId)
    return true
  }

  async moveOrderToTrash(orderId: string): Promise<boolean> {
    return this.updateOrderStatus(orderId, "deleted")
  }

  async restoreOrder(orderId: string): Promise<boolean> {
    return this.updateOrderStatus(orderId, "pending")
  }

  async permanentDeleteOrder(orderId: string): Promise<boolean> {
    await supabase.from("orders").delete().eq("id", orderId)
    return true
  }

  async deleteOrder(orderId: string): Promise<boolean> {
    const { error } = await supabase.from("orders").delete().eq("id", orderId)
    if (error) {
      console.error("[v0] Delete error:", error)
      return false
    }
    return true
  }

  private readonly centerOrderColumns =
    "id, sales_rep_id, customer_id, customer_name, status, total, total_price, items, notes, text_order, images, created_at"

  async getOwnOrder(orderId: string, ownerId: string, source?: OrderSource): Promise<Order | null> {
    if (source) {
      const centerIds = await this.getDentalCenterAccountIds()
      const isCenterAccount = centerIds.includes(ownerId)
      if (source === "dental_center" && !isCenterAccount) return null
      if (source === "rep" && isCenterAccount) return null
    }

    const columns = await this.withOrderSourceColumn(this.centerOrderColumns)
    const { data, error } = await supabase
      .from("orders")
      .select(columns)
      .eq("id", orderId)
      .eq("sales_rep_id", ownerId)
      .maybeSingle()

    if (error) {
      console.error("[v0] Error fetching own order:", error)
      return null
    }
    return data as Order | null
  }

  async updateOwnDraftOrder(
    orderId: string,
    ownerId: string,
    updates: Partial<Order>,
  ): Promise<Order | null> {
    const centerIds = await this.getDentalCenterAccountIds()
    if (!centerIds.includes(ownerId)) return null

    const allowedUpdates: Partial<Order> = {}
    if (updates.customer_name !== undefined) allowedUpdates.customer_name = updates.customer_name
    if (updates.status !== undefined) allowedUpdates.status = updates.status
    if (updates.total !== undefined) allowedUpdates.total = updates.total
    if (updates.total_price !== undefined) allowedUpdates.total_price = updates.total_price
    if (updates.items !== undefined) allowedUpdates.items = updates.items
    if (updates.notes !== undefined) allowedUpdates.notes = updates.notes
    if (updates.text_order !== undefined) allowedUpdates.text_order = updates.text_order
    if (updates.images !== undefined) allowedUpdates.images = updates.images

    const supportsSource = await this.supportsOrderSourceColumn()
    if (supportsSource) {
      allowedUpdates.order_source = "dental_center"
    }

    const columns = supportsSource ? `${this.centerOrderColumns}, order_source` : this.centerOrderColumns
    const { data, error } = await supabase
      .from("orders")
      .update(allowedUpdates)
      .eq("id", orderId)
      .eq("sales_rep_id", ownerId)
      .eq("status", "draft")
      .select(columns)
      .maybeSingle()

    if (error) {
      console.error("[v0] Error updating own draft order:", error)
      throw error
    }
    return data as Order | null
  }

  async deleteOwnDraftOrder(orderId: string, ownerId: string): Promise<boolean> {
    const centerIds = await this.getDentalCenterAccountIds()
    if (!centerIds.includes(ownerId)) return false

    const { data, error } = await supabase
      .from("orders")
      .delete()
      .eq("id", orderId)
      .eq("sales_rep_id", ownerId)
      .eq("status", "draft")
      .select("id")
      .maybeSingle()

    if (error) {
      console.error("[v0] Error deleting own draft order:", error)
      return false
    }
    return Boolean(data)
  }

  /**
   * Lets a sales rep edit a submitted order while it is still waiting for
   * sales to print it. The name/owner/status/source filters are part of the
   * update itself, so the lock is enforced atomically: once sales marks the
   * order as printed the update matches no row and null is returned.
   */
  async updateOwnPendingOrder(
    orderId: string,
    ownerId: string,
    updates: Pick<Partial<Order>, "text_order" | "notes" | "images">,
    editorName?: string,
  ): Promise<Order | null> {
    // Dental center accounts keep their own draft-only editing path.
    const centerIds = await this.getDentalCenterAccountIds()
    if (centerIds.includes(ownerId)) return null

    const supportsSource = await this.supportsOrderSourceColumn()
    const supportsEditTracking = await this.supportsOrderEditColumns()

    const allowedUpdates: Partial<Order> = {}
    if (updates.text_order !== undefined) allowedUpdates.text_order = updates.text_order
    if (updates.notes !== undefined) allowedUpdates.notes = updates.notes
    if (updates.images !== undefined) allowedUpdates.images = updates.images
    if (supportsEditTracking) {
      allowedUpdates.last_edited_at = new Date().toISOString()
      allowedUpdates.last_edited_by = ownerId
    }
    if (Object.keys(allowedUpdates).length === 0) return null

    const columns = await this.withOrderEditColumns(
      await this.withOrderSourceColumn(this.centerOrderColumns),
    )

    let query: any = supabase
      .from("orders")
      .update(allowedUpdates)
      .eq("id", orderId)
      .eq("sales_rep_id", ownerId)
      .eq("status", "pending")

    if (supportsSource) {
      query = query.eq("order_source", "rep")
    }

    const { data, error } = await query.select(columns).maybeSingle()

    if (error) {
      console.error("[v0] Error updating pending order:", error)
      throw error
    }

    const updatedOrder = (data as unknown as Order | null) ?? null
    if (updatedOrder) {
      const repLabel = editorName?.trim()
      await this.notifyActiveAdmins(
        `تعديل طلبية: ${updatedOrder.customer_name || "عميل"} قبل الطباعة${repLabel ? ` — بواسطة ${repLabel}` : ""}`,
        "system",
        updatedOrder.id,
      )
    }
    return updatedOrder
  }

  /* ---------- Order Items ---------- */
  async getOrderItems(orderId?: string): Promise<OrderItem[]> {
    let query = supabase.from("order_items").select("*")

    if (orderId) {
      query = query.eq("order_id", orderId)
    }

    const { data, error } = await query
    
    if (error) {
      console.error("[v0] Error fetching order items:", error)
      return []
    }
    
    // Map the data to OrderItem interface, handling missing price column
    return (data || []).map((item: any) => ({
      id: item.id,
      order_id: item.order_id,
      product_name: item.product_name || item.name || '',
      quantity: item.quantity || 0,
      price: item.price || item.unit_price || 0,
    }))
  }

  /* ---------- Notifications ---------- */
  async getNotifications(options?: {
    userId?: string
    unreadOnly?: boolean
    limit?: number
  }): Promise<Notification[]> {
    let query = supabase
      .from("notifications")
      .select("id, user_id, message, type, is_read, created_at, related_order_id")
      .not("type", "in", `(${PROMOTER_NOTIFICATION_TYPES.map((type) => `"${type}"`).join(",")})`)
      .order("created_at", { ascending: false })

    if (options?.userId) {
      query = query.eq("user_id", options.userId)
    }

    if (options?.unreadOnly) {
      query = query.eq("is_read", false)
    }

    if (options?.limit) {
      query = query.limit(options.limit)
    } else {
      query = query.limit(50) // Default limit
    }

    const { data, error } = await query
    if (error) {
      console.error("[v0] Error fetching notifications:", error)
      throw error
    }
    return data || []
  }

  async addNotification(notification: Notification): Promise<void> {
    const { error } = await supabase.from("notifications").insert(notification)
    if (error) {
      console.error("[v0] Error adding notification:", error)
      toast.error("تعذر إضافة الإشعار")
    }
  }

  async markNotificationAsRead(notificationId: string, userId: string): Promise<NotificationReadDiagnostic> {
    const { data, count, error } = await supabase
      .from("notifications")
      .update({ is_read: true }, { count: "exact" })
      .eq("id", notificationId)
      .eq("user_id", userId)
      .select("id, user_id, is_read")

    const hasUpdatedRow = Boolean(data?.some((row) => row.is_read === true && row.user_id === userId))
    const diagnosticError = error
      ? {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        }
      : !hasUpdatedRow
        ? { message: "Notification was not found for this session user or could not be updated" }
        : null
    const diagnostic: NotificationReadDiagnostic = {
      notificationId,
      sessionUserId: userId,
      affectedCount: count,
      dataLength: data?.length ?? 0,
      returnedRows: (data ?? []).map(({ id, user_id, is_read }) => ({ id, user_id, is_read })),
      error: diagnosticError,
    }

    console.info("[v0] markNotificationAsRead result", {
      notificationId,
      sessionUserId: userId,
      affectedCount: count,
      dataLength: data?.length ?? 0,
      returnedRows: (data ?? []).map(({ id, user_id, is_read }) => ({
        id,
        user_id,
        is_read,
        userIdMatchesSession: user_id === userId,
      })),
      error: error ?? (diagnosticError ? new Error(diagnosticError.message) : null),
    })

    if (error || diagnosticError) {
      console.error("[v0] Error marking notification as read:", error ?? diagnosticError)
    }

    return diagnostic
  }

  async getUnreadNotificationCount(userId: string): Promise<number> {
    const { count, error } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("is_read", false)
      .neq("type", "broadcast")
      .not("type", "in", `(${PROMOTER_NOTIFICATION_TYPES.map((type) => `"${type}"`).join(",")})`)

    if (error) {
      console.error("[v0] Error fetching unread notification count:", error)
      throw error
    }

    return count ?? 0
  }

  async deleteNotification(notificationId: string): Promise<void> {
    await supabase.from("notifications").delete().eq("id", notificationId)
  }

  /* ---------- Customers ---------- */
  async getCustomers(salesRepId?: string): Promise<Customer[]> {
    let query = supabase.from("customers").select("id, sales_rep_id, name, phone, address, created_at")

    if (salesRepId) {
      query = query.eq("sales_rep_id", salesRepId)
    }

    const { data } = await query.limit(500)
    return data || []
  }

  async addCustomer(customer: Partial<Customer>): Promise<Customer> {
    const { data } = await supabase
      .from("customers")
      .insert(customer)
      .select("id, sales_rep_id, name, phone, address, created_at")
      .single()
    return data as Customer
  }

  async updateCustomer(customerId: string, updates: Partial<Customer>): Promise<Customer> {
    const { data } = await supabase
      .from("customers")
      .update(updates)
      .eq("id", customerId)
      .select("id, sales_rep_id, name, phone, address, created_at")
      .single()
    return data as Customer
  }

  /* ---------- Product Groups ---------- */
  async getProductGroups(): Promise<ProductGroup[]> {
    const { data } = await supabase
      .from("product_groups")
      .select("id, name, description, sort_order")
      .order("sort_order", { ascending: true })
    return data || []
  }

  async addProductGroup(group: Partial<ProductGroup>): Promise<ProductGroup> {
    const { data } = await supabase
      .from("product_groups")
      .insert(group)
      .select("id, name, description, sort_order")
      .single()
    return data as ProductGroup
  }

  async updateProductGroup(groupId: string, updates: Partial<ProductGroup>): Promise<ProductGroup> {
    const { data } = await supabase
      .from("product_groups")
      .update(updates)
      .eq("id", groupId)
      .select("id, name, description")
      .single()
    return data as ProductGroup
  }

  async deleteProductGroup(groupId: string): Promise<void> {
    await supabase.from("product_groups").delete().eq("id", groupId)
  }

  /* ---------- Products ---------- */
  async getProducts(): Promise<Product[]> {
    const baseColumns = "id, group_id, name, code, price, description, unit, sort_order, display_order"
    const queryProducts = (columns: string) =>
      supabase
        .from("products")
        .select(columns)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true })

    const withImage = await queryProducts(`${baseColumns}, image_url`)
    if (!withImage.error) return (withImage.data || []) as unknown as Product[]

    // Keep the catalog usable until the optional image_url migration is applied.
    if (withImage.error.code === "42703") {
      const withoutImage = await queryProducts(baseColumns)
      if (withoutImage.error) throw new Error(withoutImage.error.message)
      return (withoutImage.data || []) as unknown as Product[]
    }

    throw new Error(withImage.error.message)
  }

  async addProduct(product: Partial<Product>): Promise<Product> {
    const { data, error } = await supabase.from("products").insert(product).select("*").single()
    if (error) throw new Error(error.message)
    return data as Product
  }

  async addProducts(products: Partial<Product>[]): Promise<Product[]> {
    if (products.length === 0) return []
    const { data, error } = await supabase.from("products").insert(products).select("*")
    if (error) throw new Error(error.message)
    return (data || []) as Product[]
  }

  async updateProduct(productId: string, updates: Partial<Product>): Promise<Product> {
    const { data, error } = await supabase
      .from("products")
      .update(updates)
      .eq("id", productId)
      .select("*")
      .single()
    if (error) throw new Error(error.message)
    return data as Product
  }

  async deleteProduct(productId: string): Promise<void> {
    await supabase.from("products").delete().eq("id", productId)
  }

  /* ---------- Broadcast Messages ---------- */
  async getBroadcastMessages(options?: { activeOnly?: boolean; limit?: number }): Promise<BroadcastMessage[]> {
    try {
      let query = supabase
        .from("broadcast_messages")
        .select("id, created_by, message, message_type, is_active, created_at")
        .order("created_at", { ascending: false })

      if (options?.activeOnly) {
        query = query.eq("is_active", true)
      }

      if (options?.limit) {
        query = query.limit(options.limit)
      } else {
        query = query.limit(10)
      }

      const { data, error } = await query
      
      if (error) {
        console.error("[v0] Broadcast messages query error:", error.code)
        return []
      }

      // Map database columns to expected interface
      return (data || []).map((item: any) => ({
        id: item.id,
        admin_id: item.created_by,
        message: item.message,
        type: item.message_type || 'info',
        is_active: item.is_active,
        created_at: item.created_at,
      }))
    } catch (err) {
      return []
    }
  }

  async addBroadcastMessage(message: BroadcastMessage): Promise<void> {
    await supabase.from("broadcast_messages").insert({
      created_by: message.admin_id,
      message: message.message,
      message_type: message.type || 'info',
      is_active: message.is_active ?? true,
    })
  }

  async updateBroadcastMessage(messageId: string, updates: Partial<BroadcastMessage>): Promise<BroadcastMessage> {
    const dbUpdates: any = {}
    if (updates.message !== undefined) dbUpdates.message = updates.message
    if (updates.type !== undefined) dbUpdates.message_type = updates.type
    if (updates.is_active !== undefined) dbUpdates.is_active = updates.is_active
    
    const { data } = await supabase
      .from("broadcast_messages")
      .update(dbUpdates)
      .eq("id", messageId)
      .select("id, created_by, message, message_type, is_active, created_at")
      .single()
    
    if (!data) return {} as BroadcastMessage
    
    return {
      id: data.id,
      admin_id: data.created_by,
      message: data.message,
      type: data.message_type || 'info',
      is_active: data.is_active,
      created_at: data.created_at,
    }
  }

  async deleteBroadcastMessage(messageId: string): Promise<void> {
    await supabase.from("broadcast_messages").delete().eq("id", messageId)
  }

  /* ---------- Yearly Targets & Deductions ---------- */
  async getYearlyTarget(repId: string, year: number): Promise<YearlyTarget | null> {
    try {
      const { data, error } = await supabase
        .from("yearly_targets")
        .select("id, sales_rep_id, year, yearly_target, created_at")
        .eq("sales_rep_id", repId)
        .eq("year", year)
        .maybeSingle()

      if (error) {
        console.error("[v0] Error fetching yearly target:", error)
        return null
      }

      if (data) {
        return {
          ...data,
          remaining_amount: data.yearly_target || 0,
        } as YearlyTarget
      }
      return null
    } catch (err) {
      console.error("[v0] Exception in getYearlyTarget:", err)
      return null
    }
  }

  async setYearlyTarget(repId: string, year: number, amount: number): Promise<boolean> {
    try {
      // First check if record exists
      const { data: existingData } = await supabase
        .from("yearly_targets")
        .select("id")
        .eq("sales_rep_id", repId)
        .eq("year", year)
        .maybeSingle()

      if (existingData) {
        // Update existing record
        const { error: updateError } = await supabase
          .from("yearly_targets")
          .update({ yearly_target: amount })
          .eq("id", existingData.id)

        if (updateError) {
          console.error("[v0] Error updating target:", updateError)
          return false
        }
      } else {
        // Insert new record
        const { error: insertError } = await supabase.from("yearly_targets").insert({
          sales_rep_id: repId,
          year,
          yearly_target: amount,
        })

        if (insertError) {
          console.error("[v0] Error inserting target:", insertError)
          return false
        }
      }

      return true
    } catch (error) {
      console.error("[v0] Error setting yearly target:", error)
      return false
    }
  }

  async getDeductions(repId: string, year: number): Promise<TargetDeduction[]> {
    try {
      const { data, error } = await supabase
        .from("target_deductions")
        .select("id, sales_rep_id, year, month, amount, reason, created_at")
        .eq("sales_rep_id", repId)
        .eq("year", year)
        .order("created_at", { ascending: false })

      if (error) {
        console.error("[v0] Error fetching deductions:", error)
        return []
      }

      if (Array.isArray(data)) {
        return data.map((d: any) => ({
          id: d.id,
          sales_rep_id: d.sales_rep_id,
          year: d.year,
          month: typeof d.month === "string" ? d.month : String(d.month),
          deduction_amount: Number(d.amount) || 0,
          notes: d.reason || "",
          created_at: d.created_at,
        })) as TargetDeduction[]
      }
      return []
    } catch (err) {
      console.error("[v0] Exception in getDeductions:", err)
      return []
    }
  }

  async addDeduction(repId: string, year: number, month: number, amount: number, notes?: string): Promise<boolean> {
    try {
      const monthNames = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
      ]
      const monthName = monthNames[month - 1] || "January"

      const { error } = await supabase.from("target_deductions").insert({
        sales_rep_id: repId,
        year,
        month: monthName,
        amount: Number(amount) || 0,
        reason: notes || null,
      })

      if (error) {
        console.error("[v0] Error adding deduction:", error.message)
        return false
      }

      return true
    } catch (error: any) {
      console.error("[v0] Exception adding deduction:", error?.message)
      return false
    }
  }

  async deleteDeduction(deductionId: string): Promise<boolean> {
    try {
      const { error } = await supabase.from("target_deductions").delete().eq("id", deductionId)
      return !error
    } catch (error) {
      console.error("[v0] Error deleting deduction:", error)
      return false
    }
  }

  async getTotalDeductions(repId: string, year: number): Promise<number> {
    try {
      const deductions = await this.getDeductions(repId, year)
      return deductions.reduce((sum, d) => sum + d.deduction_amount, 0)
    } catch {
      return 0
    }
  }

  async resetYearlyTarget(repId: string, year: number): Promise<boolean> {
    try {
      // Delete all deductions for this rep and year
      await supabase.from("target_deductions").delete().eq("sales_rep_id", repId).eq("year", year)

      // Reset the yearly target to 0
      const { error } = await supabase
        .from("yearly_targets")
        .update({
          yearly_target: 0,
        })
        .eq("sales_rep_id", repId)
        .eq("year", year)

      if (error) {
        console.error("[v0] Error resetting yearly target:", error)
        return false
      }

      return true
    } catch (error) {
      console.error("[v0] Error resetting yearly target:", error)
      return false
    }
  }

  /* ---------- Advances ---------- */
  async getAdvances(options?: { status?: string; limit?: number }): Promise<Advance[]> {
    let query = supabase
      .from("advances")
      .select(
        "id, user_id, amount, monthly_deduction, total_paid, remaining_amount, status, notes, created_at, updated_at",
      )
      .order("created_at", { ascending: false })

    if (options?.status) {
      query = query.eq("status", options.status)
    }

    if (options?.limit) {
      query = query.limit(options.limit)
    } else {
      query = query.limit(100)
    }

    const { data } = await query
    return data || []
  }

  async getAdvancesByUser(userId: string): Promise<Advance[]> {
    const { data } = await supabase
      .from("advances")
      .select(
        "id, user_id, amount, monthly_deduction, total_paid, remaining_amount, status, notes, created_at, updated_at",
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50)
    return data || []
  }

  async getActiveAdvance(userId: string): Promise<Advance | null> {
    const { data } = await supabase
      .from("advances")
      .select(
        "id, user_id, amount, monthly_deduction, total_paid, remaining_amount, status, notes, created_at, updated_at",
      )
      .eq("user_id", userId)
      .eq("status", "active")
      .single()
    return data as Advance | null
  }

  async addAdvance(advance: Partial<Advance>): Promise<Advance | null> {
    try {
      const { data, error } = await supabase
        .from("advances")
        .insert({
          ...advance,
          remaining_amount: advance.amount,
          total_paid: 0,
          status: "active",
        })
        .select(
          "id, user_id, amount, monthly_deduction, total_paid, remaining_amount, status, notes, created_at, updated_at",
        )
        .single()

      if (error) {
        console.error("[v0] Error adding advance:", error)
        return null
      }
      return data as Advance
    } catch (error) {
      console.error("[v0] Error adding advance:", error)
      return null
    }
  }

  async updateAdvance(advanceId: string, updates: Partial<Advance>): Promise<Advance | null> {
    try {
      const { data, error } = await supabase
        .from("advances")
        .update(updates)
        .eq("id", advanceId)
        .select(
          "id, user_id, amount, monthly_deduction, total_paid, remaining_amount, status, notes, created_at, updated_at",
        )
        .single()

      if (error) {
        console.error("[v0] Error updating advance:", error)
        return null
      }
      return data as Advance
    } catch (error) {
      console.error("[v0] Error updating advance:", error)
      return null
    }
  }

  async cancelAdvance(advanceId: string): Promise<boolean> {
    try {
      const { error } = await supabase.from("advances").update({ status: "cancelled" }).eq("id", advanceId)

      return !error
    } catch (error) {
      console.error("[v0] Error cancelling advance:", error)
      return false
    }
  }

  /* ---------- Advance Payments ---------- */
  async getAdvancePayments(advanceId: string): Promise<AdvancePayment[]> {
    const { data } = await supabase
      .from("advance_payments")
      .select("id, advance_id, amount, payment_date, notes, created_at")
      .eq("advance_id", advanceId)
      .order("payment_date", { ascending: false })
      .limit(100)
    return data || []
  }

  async addAdvancePayment(advanceId: string, amount: number, notes?: string): Promise<boolean> {
    try {
      const { data: advance } = await supabase
        .from("advances")
        .select("id, amount, total_paid")
        .eq("id", advanceId)
        .single()

      if (!advance) return false

      const { error: paymentError } = await supabase.from("advance_payments").insert({
        advance_id: advanceId,
        amount,
        payment_date: new Date().toISOString().split("T")[0],
        notes,
      })

      if (paymentError) {
        console.error("[v0] Error adding payment:", paymentError)
        return false
      }

      const newTotalPaid = (advance.total_paid || 0) + amount
      const newRemaining = advance.amount - newTotalPaid
      const newStatus = newRemaining <= 0 ? "completed" : "active"

      const { error: updateError } = await supabase
        .from("advances")
        .update({
          total_paid: newTotalPaid,
          remaining_amount: Math.max(0, newRemaining),
          status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq("id", advanceId)

      if (updateError) {
        console.error("[v0] Error updating advance:", updateError)
        return false
      }

      return true
    } catch (error) {
      console.error("[v0] Error adding advance payment:", error)
      return false
    }
  }

  async deleteAdvancePayment(paymentId: string): Promise<boolean> {
    try {
      const { data: payment } = await supabase
        .from("advance_payments")
        .select("id, advance_id, amount")
        .eq("id", paymentId)
        .single()

      if (!payment) return false

      const { data: advance } = await supabase
        .from("advances")
        .select("id, amount, total_paid")
        .eq("id", payment.advance_id)
        .single()

      if (!advance) return false

      const { error: deleteError } = await supabase.from("advance_payments").delete().eq("id", paymentId)

      if (deleteError) {
        console.error("[v0] Error deleting payment:", deleteError)
        return false
      }

      const newTotalPaid = Math.max(0, (advance.total_paid || 0) - payment.amount)
      const newRemaining = advance.amount - newTotalPaid

      const { error: updateError } = await supabase
        .from("advances")
        .update({
          total_paid: newTotalPaid,
          remaining_amount: newRemaining,
          status: newRemaining > 0 ? "active" : "completed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", payment.advance_id)

      if (updateError) {
        console.error("[v0] Error updating advance after delete:", updateError)
        return false
      }

      return true
    } catch (error) {
      console.error("[v0] Error deleting advance payment:", error)
      return false
    }
  }

  /* ---------- Bank Transfers ---------- */
  async getBankTransfers(salesRepId?: string): Promise<BankTransfer[]> {
    try {
      let query = supabase.from("bank_transfers").select("*")

      if (salesRepId) {
        query = query.eq("sales_rep_id", salesRepId)
      }

      const { data, error } = await query.order("created_at", { ascending: false })

      if (error) {
        console.error("[v0] Error fetching bank transfers:", error)
        return []
      }

      return (data || []) as BankTransfer[]
    } catch (error) {
      console.error("[v0] Error fetching bank transfers:", error)
      return []
    }
  }

  async addBankTransfer(transfer: Omit<BankTransfer, "id" | "created_at" | "updated_at">): Promise<BankTransfer | null> {
    try {
      const { data, error } = await supabase
        .from("bank_transfers")
        .insert([
          {
            ...transfer,
            status: transfer.status || "pending",
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        ])
        .select()
        .single()

      if (error) {
        console.error("[v0] Error adding bank transfer:", error)
        return null
      }

      const created = data as BankTransfer
      await this.notifyActiveAdmins(
        `حوالة جديدة من ${created.sales_rep_name || transfer.sales_rep_name || "مندوب"} بمبلغ ${formatTransferAmount(created.amount)}`,
        "system",
      )
      return created
    } catch (error) {
      console.error("[v0] Error adding bank transfer:", error)
      return null
    }
  }

  async notifyTransferDecision(
    transfer: Pick<BankTransfer, "id" | "sales_rep_id" | "customer_name" | "amount">,
    status: "approved" | "rejected",
    reason?: string,
  ): Promise<void> {
    if (!transfer.sales_rep_id) return

    const amount = formatTransferAmount(transfer.amount)
    const customer = transfer.customer_name ? ` (${transfer.customer_name})` : ""
    const cleanReason = reason?.trim()
    const message =
      status === "approved"
        ? `تم اعتماد حوالتك بمبلغ ${amount}${customer}`
        : `تم رفض حوالتك بمبلغ ${amount}${customer}${cleanReason ? ` — السبب: ${cleanReason}` : ""}`

    try {
      await this.addNotification({
        user_id: transfer.sales_rep_id,
        message,
        type: "system",
        is_read: false,
      })
    } catch (error) {
      console.error("[v0] Error notifying sales rep about transfer decision:", error)
    }
  }

  async updateBankTransferStatus(transferId: string, status: "pending" | "approved" | "rejected", notes?: string): Promise<boolean> {
    try {
      const update: { status: string; updated_at: string; notes?: string } = {
        status,
        updated_at: new Date().toISOString(),
      }

      // Rejection reason is stored in the existing notes column; omit it when not provided so other transitions leave it untouched.
      const reason = typeof notes === "string" ? notes.trim() : ""
      if (reason) {
        update.notes = reason
      }

      const { error } = await supabase
        .from("bank_transfers")
        .update(update)
        .eq("id", transferId)

      if (error) {
        console.error("[v0] Error updating transfer status:", error)
        return false
      }

      return true
    } catch (error) {
      console.error("[v0] Error updating transfer status:", error)
      return false
    }
  }

  async deleteBankTransfer(transferId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from("bank_transfers")
        .delete()
        .eq("id", transferId)

      if (error) {
        console.error("[v0] Error deleting transfer:", error)
        return false
      }

      return true
    } catch (error) {
      console.error("[v0] Error deleting transfer:", error)
      return false
    }
  }

  async getPendingBankTransfers(): Promise<BankTransfer[]> {
    try {
      const { data, error } = await supabase
        .from("bank_transfers")
        .select("*")
        .eq("status", "pending")
        .order("created_at", { ascending: false })

      if (error) {
        console.error("[v0] Error fetching pending transfers:", error)
        return []
      }

      return (data || []) as BankTransfer[]
    } catch (error) {
      console.error("[v0] Error fetching pending transfers:", error)
      return []
    }
  }

  /* ---------- Banks ---------- */
  async getBanks(): Promise<Bank[]> {
    try {
      const { data, error } = await supabase
        .from("banks")
        .select("id, name, created_at")
        .order("name", { ascending: true })

      if (error) {
        console.error("[v0] Error fetching banks:", error)
        return []
      }

      return (data || []) as Bank[]
    } catch (error) {
      console.error("[v0] Error fetching banks:", error)
      return []
    }
  }

  async addBank(name: string): Promise<Bank | null> {
    try {
      const trimmed = name.trim()
      if (!trimmed) return null

      const { data, error } = await supabase
        .from("banks")
        .insert([{ name: trimmed }])
        .select()
        .single()

      if (error) {
        console.error("[v0] Error adding bank:", error)
        return null
      }

      return data as Bank
    } catch (error) {
      console.error("[v0] Error adding bank:", error)
      return null
    }
  }

  async deleteBank(id: string): Promise<boolean> {
    try {
      const { error } = await supabase.from("banks").delete().eq("id", id)
      if (error) {
        console.error("[v0] Error deleting bank:", error)
        return false
      }
      return true
    } catch (error) {
      console.error("[v0] Error deleting bank:", error)
      return false
    }
  }
}

/* =======================
   Export
======================= */

export const db = new Database()

function getMonthNumber(monthName: string): number {
  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ]
  return monthNames.indexOf(monthName) + 1
}
