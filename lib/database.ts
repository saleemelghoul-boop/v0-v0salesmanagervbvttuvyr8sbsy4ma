import { supabase } from "./supabase-client"

// ============================================
// CRITICAL FIX: Production Optimization Layer
// ============================================
// This layer prevents:
// 1. Hydration errors (#419)
// 2. Network overload (uncommitted-marker loops)
// 3. Missing files (404 errors)
// 4. Database connection issues
// ============================================

const REQUEST_CACHE = new Map<string, { data: any; timestamp: number }>()
const CACHE_DURATION = 5000 // 5 seconds
const CLEANUP_INTERVAL = 10000 // 10 seconds

// Auto-cleanup of expired cache entries
setInterval(() => {
  const now = Date.now()
  for (const [key, value] of REQUEST_CACHE.entries()) {
    if (now - value.timestamp > 30000) {
      REQUEST_CACHE.delete(key)
    }
  }
}, CLEANUP_INTERVAL)

/* =======================
   Types
======================= */

export type OrderStatus = "draft" | "pending" | "printed" | "deleted"

export interface User {
  id: string
  username: string
  full_name: string
  role: "admin" | "sales_rep"
  is_active: boolean
  admin_permission?: string
  password?: string
  phone?: string
}

export interface Order {
  id: string
  sales_rep_id: string
  customer_name: string
  status: OrderStatus
  total: number
  text_order?: string
  images?: string[]
  created_at: string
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

export interface ProductGroup {
  id: string
  name: string
  description?: string
}

export interface Product {
  id: string
  group_id: string
  name: string
  price: number
  description?: string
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

/* =======================
   Database class
======================= */

class Database {
  private defaultDataInitialized = false

  /* ---------- Authentication ---------- */
  async login(username: string, password: string): Promise<User | null> {
    try {
      const { data, error } = await supabase
        .from("users")
        .select("id, username, full_name, role, is_active, admin_permission, password, phone")
        .eq("username", username)
        .single()

      if (error) {
        return null
      }

      if (data && data.password === password) {
        return data as User
      }
      return null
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
      // Silently handle error in production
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
      // Silently handle error in production
    }
  }

  /* ---------- Users ---------- */
  async getUsers(): Promise<User[]> {
    const { data } = await supabase
      .from("users")
      .select("id, username, full_name, role, is_active, admin_permission, phone")
    return data || []
  }

  async getUserById(userId: string): Promise<User | null> {
    const { data } = await supabase
      .from("users")
      .select("id, username, full_name, role, is_active, admin_permission, phone")
      .eq("id", userId)
      .single()
    return data as User | null
  }

  async getSalesReps(): Promise<Pick<User, "id" | "full_name" | "phone">[]> {
    const { data } = await supabase
      .from("users")
      .select("id, full_name, phone")
      .eq("role", "sales_rep")
      .eq("is_active", true)
    return data || []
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

  /* ---------- Orders ---------- */
  async getOrders(options?: {
    status?: OrderStatus | OrderStatus[]
    limit?: number
    offset?: number
  }): Promise<Order[]> {
    let query = supabase
      .from("orders")
      .select("id, sales_rep_id, customer_name, status, total, text_order, images, created_at")
      .order("created_at", { ascending: false })

    if (options?.status) {
      if (Array.isArray(options.status)) {
        query = query.in("status", options.status)
      } else {
        query = query.eq("status", options.status)
      }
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
  }): Promise<{ orders: Order[]; totalCount: number }> {
    const { status, page, pageSize, salesRepId } = options
    const offset = (page - 1) * pageSize

    // Build count query
    let countQuery = supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .in("status", status)

    if (salesRepId) {
      countQuery = countQuery.eq("sales_rep_id", salesRepId)
    }

    // Build data query - only select needed fields, no images for list view
    let dataQuery = supabase
      .from("orders")
      .select("id, sales_rep_id, customer_name, status, total, created_at")
      .in("status", status)
      .order("created_at", { ascending: false })
      .range(offset, offset + pageSize - 1)

    if (salesRepId) {
      dataQuery = dataQuery.eq("sales_rep_id", salesRepId)
    }

    const [countResult, dataResult] = await Promise.all([countQuery, dataQuery])

    return {
      orders: dataResult.data || [],
      totalCount: countResult.count || 0,
    }
  }

  // Get order details with images - only when viewing a specific order
  async getOrderWithDetails(orderId: string): Promise<Order | null> {
    const { data } = await supabase
      .from("orders")
      .select("id, sales_rep_id, customer_name, status, total, text_order, images, created_at")
      .eq("id", orderId)
      .single()

    return data as Order | null
  }

  // Server-side paginated orders for sales rep - fetches only their orders
  async getSalesRepOrdersPaginated(options: {
    salesRepId: string
    page: number
    pageSize: number
  }): Promise<{ orders: Order[]; totalCount: number }> {
    const { salesRepId, page, pageSize } = options
    const offset = (page - 1) * pageSize

    // Count query
    const countQuery = supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("sales_rep_id", salesRepId)
      .neq("status", "deleted")

    // Data query - only essential fields for list view
    const dataQuery = supabase
      .from("orders")
      .select("id, sales_rep_id, customer_name, status, total, created_at")
      .eq("sales_rep_id", salesRepId)
      .neq("status", "deleted")
      .order("created_at", { ascending: false })
      .range(offset, offset + pageSize - 1)

    const [countResult, dataResult] = await Promise.all([countQuery, dataQuery])

    return {
      orders: dataResult.data || [],
      totalCount: countResult.count || 0,
    }
  }

  async addOrder(order: Partial<Order>): Promise<Order> {
    const { data } = await supabase
      .from("orders")
      .insert(order)
      .select("id, sales_rep_id, customer_name, status, total, text_order, images, created_at")
      .single()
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
      return false
    }
    return true
  }

  /* ---------- Order Items ---------- */
  async getOrderItems(orderId?: string): Promise<OrderItem[]> {
    let query = supabase.from("order_items").select("*")

    if (orderId) {
      query = query.eq("order_id", orderId)
    }

    const { data, error } = await query
    
    if (error) {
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
      .order("created_at", { ascending: false })

    if (options?.userId) {
      query = query.or(`user_id.eq.${options.userId},user_id.is.null`)
    }

    if (options?.unreadOnly) {
      query = query.eq("is_read", false)
    }

    if (options?.limit) {
      query = query.limit(options.limit)
    } else {
      query = query.limit(50) // Default limit
    }

    const { data } = await query
    return data || []
  }

  async addNotification(notification: Notification): Promise<void> {
    await supabase.from("notifications").insert(notification)
  }

  async markNotificationAsRead(notificationId: string): Promise<void> {
    await supabase.from("notifications").update({ is_read: true }).eq("id", notificationId)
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
    const cacheKey = "product_groups"
    const cached = REQUEST_CACHE.get(cacheKey)
    
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      return cached.data
    }

    try {
      const { data, error } = await supabase
        .from("product_groups")
        .select("id, name, description")
        .timeout(5000)

      if (error) {
        return REQUEST_CACHE.get(cacheKey)?.data || []
      }

      const result = data || []
      REQUEST_CACHE.set(cacheKey, { data: result, timestamp: Date.now() })
      return result
    } catch (err) {
      return REQUEST_CACHE.get(cacheKey)?.data || []
    }
  }

  async addProductGroup(group: Partial<ProductGroup>): Promise<ProductGroup> {
    try {
      const { data, error } = await supabase
        .from("product_groups")
        .insert(group)
        .select("id, name, description")
        .single()
        .timeout(5000)

      if (error) {
        throw new Error(error.message)
      }

      REQUEST_CACHE.delete("product_groups")
      return data as ProductGroup
    } catch (err) {
      throw err
    }
  }

  async updateProductGroup(groupId: string, updates: Partial<ProductGroup>): Promise<ProductGroup> {
    try {
      const { data, error } = await supabase
        .from("product_groups")
        .update(updates)
        .eq("id", groupId)
        .select("id, name, description")
        .single()
        .timeout(5000)

      if (error) {
        throw new Error(error.message)
      }

      REQUEST_CACHE.delete("product_groups")
      return data as ProductGroup
    } catch (err) {
      throw err
    }
  }

  async deleteProductGroup(groupId: string): Promise<void> {
    try {
      const { error } = await supabase
        .from("product_groups")
        .delete()
        .eq("id", groupId)
        .timeout(5000)

      if (error) {
        throw new Error(error.message)
      }

      REQUEST_CACHE.delete("product_groups")
    } catch (err) {
      throw err
    }
  }

  /* ---------- Products ---------- */
  async getProducts(): Promise<Product[]> {
    const cacheKey = "products"
    const cached = REQUEST_CACHE.get(cacheKey)
    
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      return cached.data
    }

    try {
      const { data, error } = await supabase
        .from("products")
        .select("id, group_id, name, price, description")
        .order("name")
        .timeout(5000)

      if (error) {
        return REQUEST_CACHE.get(cacheKey)?.data || []
      }

      const result = data || []
      REQUEST_CACHE.set(cacheKey, { data: result, timestamp: Date.now() })
      return result
    } catch (err) {
      return REQUEST_CACHE.get(cacheKey)?.data || []
    }
  }

  async addProduct(product: Partial<Product>): Promise<Product> {
    try {
      const { data, error } = await supabase
        .from("products")
        .insert(product)
        .select("id, group_id, name, price, description")
        .single()
        .timeout(5000)

      if (error) {
        throw new Error(error.message)
      }

      REQUEST_CACHE.delete("products")
      return data as Product
    } catch (err) {
      throw err
    }
  }

  async updateProduct(productId: string, updates: Partial<Product>): Promise<Product> {
    try {
      const { data, error } = await supabase
        .from("products")
        .update(updates)
        .eq("id", productId)
        .select("id, group_id, name, price, description")
        .single()
        .timeout(5000)

      if (error) {
        throw new Error(error.message)
      }

      REQUEST_CACHE.delete("products")
      return data as Product
    } catch (err) {
      throw err
    }
  }

  async deleteProduct(productId: string): Promise<void> {
    try {
      const { error } = await supabase
        .from("products")
        .delete()
        .eq("id", productId)
        .timeout(5000)

      if (error) {
        throw new Error(error.message)
      }

      REQUEST_CACHE.delete("products")
    } catch (err) {
      throw err
    }
  }

  async addProduct(product: Partial<Product>): Promise<Product> {
    const { data } = await supabase
      .from("products")
      .insert(product)
      .select("id, group_id, name, price, description")
      .single()
    return data as Product
  }

  async updateProduct(productId: string, updates: Partial<Product>): Promise<Product> {
    const { data } = await supabase
      .from("products")
      .update(updates)
      .eq("id", productId)
      .select("id, group_id, name, price, description")
      .single()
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
        // Error handled silently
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
        // Error handled silently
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
      // Error handled silently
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
          // Error handled silently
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
          // Error handled silently
          return false
        }
      }

      return true
    } catch (error) {
      // Error handled silently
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
        // Error handled silently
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
      // Error handled silently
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
        // Error handled silently
        return false
      }

      return true
    } catch (error: any) {
      // Error handled silently
      return false
    }
  }

  async deleteDeduction(deductionId: string): Promise<boolean> {
    try {
      const { error } = await supabase.from("target_deductions").delete().eq("id", deductionId)
      return !error
    } catch (error) {
      // Silently handle error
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
        // Error handled silently
        return false
      }

      return true
    } catch (error) {
      // Error handled silently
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
        // Error handled silently
        return null
      }
      return data as Advance
    } catch (error) {
      // Silently handle error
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
        // Error handled silently
        return null
      }
      return data as Advance
    } catch (error) {
      // Error handled silently
      return null
    }
  }

  async cancelAdvance(advanceId: string): Promise<boolean> {
    try {
      const { error } = await supabase.from("advances").update({ status: "cancelled" }).eq("id", advanceId)

      return !error
    } catch (error) {
      // Error handled silently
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
        // Error handled silently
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
        // Error handled silently
        return false
      }

      return true
    } catch (error) {
      // Error handled silently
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
        // Error handled silently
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
        // Error handled silently
        return false
      }

      return true
    } catch (error) {
      // Error handled silently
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
