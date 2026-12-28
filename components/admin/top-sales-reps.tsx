"use client"

import { useMemo } from "react"
import useSWR from "swr"
import { db, type Order } from "@/lib/database"
import { isDentalCenterAccount } from "@/lib/dental-center"
import { useGlobalUsers } from "@/lib/data-cache"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Trophy, Award, TrendingUp, ShoppingCart } from "lucide-react"
import type { User } from "@/lib/database"

interface RepPerformance {
  rep: User
  totalOrders: number
  completedOrders: number
  totalSales: number
  rank: number
}

// Reuse the same cache key as SalesRepsStats
const fetchOrders = async (): Promise<Order[]> => {
  return await db.getOrders({ limit: 1000 })
}

export function TopSalesReps() {
  // Use global users cache
  const { users } = useGlobalUsers()
  
  // Use SWR for orders - shares cache with SalesRepsStats
  const { data: orders = [], isLoading } = useSWR(
    "top-sales-orders",
    fetchOrders,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 60000,
      keepPreviousData: true,
    }
  )

  const topReps = useMemo(() => {
    const reps = users.filter((u) => u.role === "sales_rep" && u.is_active && !isDentalCenterAccount(u))

    // حساب أداء كل مندوب
    const repPerformance = reps.map((rep) => {
      const repOrders = orders.filter((o) => o.sales_rep_id === rep.id && o.status !== "deleted")
      const completedOrders = repOrders.filter((o) => o.status === "printed").length
      const totalOrders = repOrders.length
      const totalSales = repOrders.reduce((sum, order) => sum + order.total, 0)

      return {
        rep,
        totalOrders,
        completedOrders,
        totalSales,
        rank: 0,
      }
    })

    // ترتيب المندوبين حسب عدد الطلبيات (الأكثر مبيعاً)
    repPerformance.sort((a, b) => b.totalOrders - a.totalOrders)

    // إضافة الترتيب
    repPerformance.forEach((rep, index) => {
      rep.rank = index + 1
    })

    // أخذ أول 6 مندوبين فقط
    return repPerformance.slice(0, 6)
  }, [users, orders])

  const getMedalIcon = (rank: number) => {
    if (rank === 1) return <Trophy className="h-6 w-6 text-yellow-500" />
    if (rank === 2) return <Award className="h-6 w-6 text-gray-400" />
    if (rank === 3) return <Award className="h-6 w-6 text-amber-600" />
    return <Award className="h-5 w-5 text-muted-foreground" />
  }

  const getRankBadgeColor = (rank: number) => {
    if (rank === 1) return "bg-gradient-to-r from-yellow-400 to-yellow-600 text-white"
    if (rank === 2) return "bg-gradient-to-r from-gray-300 to-gray-500 text-white"
    if (rank === 3) return "bg-gradient-to-r from-amber-400 to-amber-600 text-white"
    return "bg-muted text-muted-foreground"
  }

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-yellow-500" />
            المندوبين الستة الأوائل
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center text-muted-foreground py-8">جاري التحميل...</div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="shadow-lg">
      <CardHeader className="bg-gradient-to-r from-primary/10 to-secondary/10">
        <CardTitle className="flex items-center gap-2 text-xl">
          <Trophy className="h-6 w-6 text-yellow-500" />
          المندوبين الستة الأوائل
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        {topReps.length === 0 ? (
          <div className="text-center text-muted-foreground py-8">لا يوجد مندوبين بعد</div>
        ) : (
          <div className="space-y-4">
            {topReps.map((repData) => (
              <div
                key={repData.rep.id}
                className={`flex items-center gap-4 p-4 rounded-lg border transition-all hover:shadow-md ${
                  repData.rank <= 3 ? "bg-accent/50 border-primary/20" : "bg-card"
                }`}
              >
                <div className="flex items-center justify-center">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-full font-bold text-lg ${getRankBadgeColor(repData.rank)}`}
                  >
                    {repData.rank <= 3 ? getMedalIcon(repData.rank) : repData.rank}
                  </div>
                </div>

                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-lg">{repData.rep.full_name}</h3>
                    {repData.rank === 1 && (
                      <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded-full font-semibold">
                        الأفضل
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">@{repData.rep.username}</p>
                </div>

                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <div className="flex items-center justify-center gap-1 text-sm text-muted-foreground">
                      <ShoppingCart className="h-3 w-3" />
                      <span>الطلبيات</span>
                    </div>
                    <div className="font-bold text-xl text-primary">{repData.totalOrders}</div>
                  </div>

                  <div>
                    <div className="text-sm text-muted-foreground">المكتملة</div>
                    <div className="font-bold text-xl text-green-600">{repData.completedOrders}</div>
                  </div>

                  <div>
                    <div className="flex items-center justify-center gap-1 text-sm text-muted-foreground">
                      <TrendingUp className="h-3 w-3" />
                      <span>المبيعات</span>
                    </div>
                    <div className="font-bold text-lg text-secondary">{repData.totalSales.toLocaleString()} د.ع</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
