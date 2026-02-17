"use client"

import type React from "react"
import { useEffect, useState, useTransition, useMemo } from "react"
import { useAuth } from "@/lib/auth-context"
import { useLanguage } from "@/lib/language-context"
import { db, type Customer } from "@/lib/database"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Plus, Store, Phone, MapPin, FileText, Trash2, ShoppingCart, Search, X } from "lucide-react"
import { Textarea } from "@/components/ui/textarea"

export function ManageCustomersView() {
  const { user } = useAuth()
  const { t, language } = useLanguage()
  const [isPending, startTransition] = useTransition()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null)
  const [deletingCustomerId, setDeletingCustomerId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    address: "",
    area: "",
    notes: "",
  })

  // Optimized search with useMemo to prevent unnecessary recalculations
  const filteredCustomers = useMemo(() => {
    if (!searchQuery.trim()) {
      return customers
    }

    const query = searchQuery.trim().toLowerCase()
    return customers.filter((customer) => {
      const matchesName = customer.name.toLowerCase().includes(query)
      const matchesPhone = customer.phone?.toLowerCase().includes(query)
      const matchesAddress = customer.address?.toLowerCase().includes(query)
      return matchesName || matchesPhone || matchesAddress
    })
  }, [searchQuery, customers])

  useEffect(() => {
    loadCustomers()
  }, [user?.id])

  const loadCustomers = async () => {
    try {
      const allCustomers = await db.getCustomers()
      const myCustomers = allCustomers.filter((c) => c.sales_rep_id === user?.id)
      setCustomers(myCustomers)
    } catch (error) {
      console.error("[v0] ❌ Error loading customers:", error)
    } finally {
      setLoading(false)
    }
  }

  const startEditCustomer = (customer: Customer) => {
    setEditingCustomer(customer)
    setFormData({
      name: customer.name,
      phone: customer.phone || "",
      address: customer.address || "",
      area: "",
      notes: "",
    })
    setIsDialogOpen(true)
  }

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault()

    startTransition(async () => {
      try {
        if (editingCustomer) {
          await db.updateCustomer(editingCustomer.id, {
            name: formData.name,
            phone: formData.phone,
            address: formData.address,
          })
          alert(t("message.customerUpdated"))
        } else {
          await db.addCustomer({
            sales_rep_id: user?.id || "",
            name: formData.name,
            phone: formData.phone,
            address: formData.address,
          })
          alert(t("message.customerAdded"))
        }

        setFormData({ name: "", phone: "", address: "", area: "", notes: "" })
        setEditingCustomer(null)
        setIsDialogOpen(false)
        await loadCustomers()
      } catch (error) {
        console.error("[v0] ❌ Error saving customer:", error)
        alert(t("message.error"))
      }
    })
  }

  const handleDeleteCustomer = (customerId: string) => {
    startTransition(async () => {
      try {
        await db.deleteCustomer(customerId)
        alert(t("message.deleteCustomerSuccess"))
        setDeletingCustomerId(null)
        await loadCustomers()
      } catch (error) {
        console.error("[v0] ❌ Error deleting customer:", error)
        alert(t("message.error"))
      }
    })
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="mt-2 text-sm text-muted-foreground">{t("loading")}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">{t("customers.manage")}</h2>
          <p className="text-sm text-muted-foreground">{t("customers.pharmacies")}</p>
        </div>
        <Dialog
          open={isDialogOpen}
          onOpenChange={(open) => {
            setIsDialogOpen(open)
            if (!open) {
              setEditingCustomer(null)
              setFormData({ name: "", phone: "", address: "", area: "", notes: "" })
            }
          }}
        >
          <DialogTrigger asChild>
            <Button size="sm" disabled={isPending}>
              <Plus className={language === "ar" ? "mr-2 h-4 w-4" : "ml-2 h-4 w-4"} />
              {t("customers.addNew")}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingCustomer ? t("customers.editTitle") : t("customers.addTitle")}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddCustomer} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="customer_name">{t("customers.name")}</Label>
                <Input
                  id="customer_name"
                  placeholder={t("customers.namePlaceholder")}
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  className={language === "ar" ? "text-right" : "text-left"}
                  disabled={editingCustomer !== null}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer_phone">{t("customers.phone")}</Label>
                <Input
                  id="customer_phone"
                  type="tel"
                  placeholder={t("customers.phonePlaceholder")}
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className={language === "ar" ? "text-right" : "text-left"}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer_area">{t("customers.area")}</Label>
                <Input
                  id="customer_area"
                  placeholder={t("customers.areaPlaceholder")}
                  value={formData.area}
                  onChange={(e) => setFormData({ ...formData, area: e.target.value })}
                  className={language === "ar" ? "text-right" : "text-left"}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer_address">{t("customers.address")}</Label>
                <Textarea
                  id="customer_address"
                  placeholder={t("customers.address")}
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className={language === "ar" ? "text-right" : "text-left"}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer_notes">{t("customers.notes")}</Label>
                <Textarea
                  id="customer_notes"
                  placeholder={t("customers.notesPlaceholder")}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className={language === "ar" ? "text-right" : "text-left"}
                />
              </div>
              <Button type="submit" className="w-full" disabled={isPending}>
                {editingCustomer ? t("customers.saveChanges") : t("customers.addNew")}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {customers.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Store className="mb-4 h-12 w-12 text-muted-foreground" />
            <p className="text-center text-muted-foreground">{t("customers.noCustomers")}</p>
            <p className="text-center text-sm text-muted-foreground">{t("customers.addToStart")}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {/* Search Bar */}
          <div className="relative">
            <Search className={`absolute top-3 h-4 w-4 text-muted-foreground ${language === "ar" ? "right-3" : "left-3"}`} />
            <Input
              type="text"
              placeholder={t("customers.searchPlaceholder") || "ابحث عن العميل..."}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`${language === "ar" ? "pr-10 pl-4 text-right" : "pl-10 pr-4 text-left"}`}
            />
            {searchQuery && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className={`absolute top-2 h-8 w-8 p-0 ${language === "ar" ? "left-1" : "right-1"}`}
                onClick={() => setSearchQuery("")}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>

          {/* Results Count */}
          {searchQuery && (
            <p className="text-xs text-muted-foreground">
              {filteredCustomers.length === 0
                ? "لم يتم العثور على عملاء"
                : `عثرت على ${filteredCustomers.length} عميل`}
            </p>
          )}

          {/* Filtered Customers List */}
          {filteredCustomers.length === 0 && searchQuery ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-8">
                <p className="text-center text-muted-foreground">لم يتم العثور على عملاء يطابقون البحث</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredCustomers.map((customer) => (
            <Card key={customer.id}>
              <CardContent className="p-4">
                <div className="space-y-2">
                  <div className="flex items-start gap-2">
                    <Store className="mt-1 h-5 w-5 text-primary" />
                    <div className="flex-1">
                      <h3 className="font-semibold">{customer.name}</h3>
                      {customer.phone && (
                        <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                          <Phone className="h-3 w-3" />
                          {customer.phone}
                        </p>
                      )}
                      {customer.area && (
                        <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                          <MapPin className="h-3 w-3" />
                          {customer.area}
                        </p>
                      )}
                      {customer.address && <p className="mt-1 text-sm text-muted-foreground">{customer.address}</p>}
                      {customer.notes && (
                        <p className="mt-2 flex items-start gap-1 text-xs text-muted-foreground">
                          <FileText className="mt-0.5 h-3 w-3" />
                          {customer.notes}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col gap-2">
                      <Button
                        size="sm"
                        variant="default"
                        className="gap-1 bg-accent hover:bg-accent/90"
                        disabled={isPending}
                        onClick={() => {
                          // This will be handled by parent component by switching tab and passing customer
                          window.dispatchEvent(new CustomEvent("createOrderForCustomer", { detail: customer }))
                        }}
                      >
                        <ShoppingCart className="h-4 w-4" />
                        {t("customers.createOrder")}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setDeletingCustomerId(customer.id)}
                        disabled={isPending}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
              ))}
            </div>
          )}
        </div>
      )}

      <AlertDialog open={deletingCustomerId !== null} onOpenChange={(open) => !open && setDeletingCustomerId(null)}>
        <AlertDialogContent>
          <AlertDialogTitle>{t("message.deleteCustomerConfirm")}</AlertDialogTitle>
          <AlertDialogDescription>
            {language === "ar" ? "لا يمكن التراجع عن هذا الإجراء" : "This action cannot be undone"}
          </AlertDialogDescription>
          <div className="flex justify-end gap-2">
            <AlertDialogCancel disabled={isPending}>{t("button.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingCustomerId && handleDeleteCustomer(deletingCustomerId)}
              disabled={isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              {t("button.delete")}
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
