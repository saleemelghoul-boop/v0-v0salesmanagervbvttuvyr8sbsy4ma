"use client"

import { useMemo } from "react"
import type { Customer } from "@/lib/database"
import { Card, CardContent } from "@/components/ui/card"
import { ShoppingCart, Calendar, AlertCircle } from "lucide-react"
import { useLanguage } from "@/lib/language-context"

interface OrderData {
  customer_id?: string
  customer_name: string
  status: string
  created_at: string
}

interface CustomerQuickStatsProps {
  customer: Customer
  orders: OrderData[]
}

export function CustomerQuickStats({ customer, orders }: CustomerQuickStatsProps) {
  const { language } = useLanguage()

  const stats = useMemo(() => {
    const customerOrders = orders.filter((o) =>
      o.customer_id ? o.customer_id === customer.id : o.customer_name === customer.name,
    )
    
    return {
      totalOrders: customerOrders.length,
      pendingOrders: customerOrders.filter((o) => o.status === "pending").length,
      draftOrders: customerOrders.filter((o) => o.status === "draft").length,
      lastOrderDate: customerOrders.length > 0
        ? new Date(customerOrders[customerOrders.length - 1].created_at).toLocaleDateString(
            language === "ar" ? "ar-EG" : "en-US"
          )
        : null,
    }
  }, [customer, orders, language])

  return (
    <div className="grid grid-cols-2 gap-2 mt-2">
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="p-2 text-center">
          <div className="flex items-center justify-center gap-1 mb-1">
            <ShoppingCart className="h-4 w-4 text-blue-600" />
            <span className="text-xl font-bold text-blue-700">{stats.totalOrders}</span>
          </div>
          <p className="text-xs text-blue-600">إجمالي الطلبيات</p>
        </CardContent>
      </Card>

      <Card className={`${stats.pendingOrders > 0 ? "bg-amber-50 border-amber-200" : "bg-gray-50 border-gray-200"}`}>
        <CardContent className="p-2 text-center">
          <div className="flex items-center justify-center gap-1 mb-1">
            <AlertCircle className={`h-4 w-4 ${stats.pendingOrders > 0 ? "text-amber-600" : "text-gray-400"}`} />
            <span className={`text-xl font-bold ${stats.pendingOrders > 0 ? "text-amber-700" : "text-gray-600"}`}>
              {stats.pendingOrders}
            </span>
          </div>
          <p className={`text-xs ${stats.pendingOrders > 0 ? "text-amber-600" : "text-gray-600"}`}>
            قيد الانتظار
          </p>
        </CardContent>
      </Card>

      {stats.lastOrderDate && (
        <Card className="bg-purple-50 border-purple-200 col-span-2">
          <CardContent className="p-2 text-center">
            <div className="flex items-center justify-center gap-1 mb-1">
              <Calendar className="h-4 w-4 text-purple-600" />
              <span className="text-sm font-semibold text-purple-700">{stats.lastOrderDate}</span>
            </div>
            <p className="text-xs text-purple-600">آخر طلبية</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
