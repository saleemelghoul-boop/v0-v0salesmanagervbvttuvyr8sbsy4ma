"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import { BarChart3, LayoutDashboard, LogOut, Moon, Sun, Users } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { db } from "@/lib/database"
import { useGlobalUsers } from "@/lib/data-cache"
import { isDentalCenterAccount } from "@/lib/dental-center"
import { useLanguage } from "@/lib/language-context"
import { useTheme } from "next-themes"
import { ManageRepsView } from "@/components/admin/manage-reps-view"
import { ForamenLogo } from "@/components/brand/foramen-logo"
import { TopDateTimeBar } from "@/components/top-date-time-bar"
import { LanguageSwitcher } from "@/components/ui/language-switcher"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { MedicalRepManagerOverview } from "@/components/admin/medical-rep-manager-overview"

type ManagerTab = "overview" | "accounts" | "reports"
type RepReportRow = { sales_rep_id: string; status: string; total: number | null; total_price: number | null }

const fetchRepReport = () => db.getSalesRepPerformanceRows()

function RepPerformanceReport() {
  const { language } = useLanguage()
  const { users, isLoading: usersLoading } = useGlobalUsers()
  const { data: orders = [], isLoading: reportLoading, error } = useSWR<RepReportRow[]>(
    "medical-rep-manager-report",
    fetchRepReport,
    { revalidateOnFocus: false, revalidateOnReconnect: false, dedupingInterval: 60000 },
  )

  const report = useMemo(() => {
    const reps = users.filter((user) => user.role === "sales_rep" && !isDentalCenterAccount(user))
    return reps.map((rep) => {
      const rows = orders.filter((row) => row.sales_rep_id === rep.id && row.status !== "deleted")
      return {
        rep,
        totalOrders: rows.length,
        waiting: rows.filter((row) => row.status === "pending").length,
        completed: rows.filter((row) => row.status === "printed").length,
        sales: rows.reduce((sum, row) => sum + (Number(row.total_price) || Number(row.total) || 0), 0),
      }
    }).sort((a, b) => b.totalOrders - a.totalOrders)
  }, [orders, users])

  const isArabic = language === "ar"
  if (usersLoading || reportLoading) {
    return <p className="py-10 text-center text-sm text-muted-foreground">{isArabic ? "جارٍ تحميل التقرير..." : "Loading report..."}</p>
  }
  if (error) {
    return <p role="alert" className="py-10 text-center text-sm text-destructive">{isArabic ? "تعذر تحميل التقرير. حاول التحديث." : "Could not load the report. Try refreshing."}</p>
  }

  const totalOrders = report.reduce((sum, row) => sum + row.totalOrders, 0)
  const totalSales = report.reduce((sum, row) => sum + row.sales, 0)
  const activeReps = report.filter((row) => row.rep.is_active).length

  return (
    <section className="flex flex-col gap-5" aria-labelledby="rep-report-title">
      <div>
        <h2 id="rep-report-title" className="text-xl font-bold">{isArabic ? "تقارير أداء المندوبين" : "Representative performance reports"}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{isArabic ? "ملخصات مجمّعة لآخر 1000 سجل دون عرض تفاصيل الطلبات." : "Aggregated summaries for the latest 1,000 records, without order details."}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-sm">{isArabic ? "عدد المندوبين النشطين" : "Active representatives"}</CardTitle><Users className="size-4 text-muted-foreground" aria-hidden="true" /></CardHeader><CardContent><p className="text-2xl font-bold">{activeReps}</p></CardContent></Card>
        <Card><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-sm">{isArabic ? "إجمالي الطلبات في التقرير" : "Orders in report"}</CardTitle><BarChart3 className="size-4 text-muted-foreground" aria-hidden="true" /></CardHeader><CardContent><p className="text-2xl font-bold">{totalOrders}</p></CardContent></Card>
        <Card><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-sm">{isArabic ? "إجمالي المبيعات" : "Total sales"}</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold">{totalSales.toLocaleString()} {isArabic ? "د.ع" : "IQD"}</p></CardContent></Card>
      </div>
      <Card>
        <CardHeader><CardTitle>{isArabic ? "ملخص كل مندوب" : "Representative summary"}</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead><tr className="border-b text-start"><th className="p-3">{isArabic ? "المندوب / المعرف" : "Representative / ID"}</th><th className="p-3">{isArabic ? "الإجمالي" : "Total"}</th><th className="p-3">{isArabic ? "قيد الانتظار" : "Pending"}</th><th className="p-3">{isArabic ? "مكتمل" : "Completed"}</th><th className="p-3">{isArabic ? "المبيعات" : "Sales"}</th></tr></thead>
              <tbody>
                {report.length === 0 ? <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">{isArabic ? "لا يوجد مندوبون لعرضهم." : "No representatives to report."}</td></tr> : report.map((row) => (
                  <tr key={row.rep.id} className="border-b last:border-0">
                    <td className="p-3"><p className="font-semibold">{row.rep.full_name}</p><p className="text-xs text-muted-foreground" dir="ltr">@{row.rep.username}</p></td>
                    <td className="p-3">{row.totalOrders}</td><td className="p-3">{row.waiting}</td><td className="p-3">{row.completed}</td><td className="p-3 font-semibold">{row.sales.toLocaleString()} {isArabic ? "د.ع" : "IQD"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </section>
  )
}

export function MedicalRepManagerDashboard() {
  const { user, logout } = useAuth()
  const { language } = useLanguage()
  const { theme, setTheme } = useTheme()
  const [activeTab, setActiveTab] = useState<ManagerTab>("overview")
  const isArabic = language === "ar"

  return (
    <div className="min-h-screen bg-background pb-8">
      <TopDateTimeBar />
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <ForamenLogo className="h-9 w-auto shrink-0 sm:h-11" priority />
            <span className="hidden h-9 w-px shrink-0 bg-border sm:block" aria-hidden="true" />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-primary sm:text-base">{user?.full_name || user?.username}</h1>
              <p className="text-xs text-muted-foreground">{isArabic ? "مدير المندوبين الطبيين" : "Medical representative manager"}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <LanguageSwitcher />
            <Button variant="ghost" size="icon" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label={isArabic ? "تبديل المظهر" : "Toggle theme"}>
              <Sun className="size-5 dark:hidden" aria-hidden="true" />
              <Moon className="hidden size-5 dark:block" aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="icon" onClick={logout} aria-label={isArabic ? "تسجيل الخروج" : "Log out"}>
              <LogOut className="size-5" aria-hidden="true" />
            </Button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 py-2 md:px-6" aria-label={isArabic ? "أقسام إدارة المندوبين" : "Representative management sections"}>
          <button type="button" aria-pressed={activeTab === "overview"} onClick={() => setActiveTab("overview")} className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${activeTab === "overview" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>
            <LayoutDashboard className="size-4" aria-hidden="true" />{isArabic ? "لوحة الأداء" : "Overview"}
          </button>
          <button type="button" aria-pressed={activeTab === "accounts"} onClick={() => setActiveTab("accounts")} className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${activeTab === "accounts" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>
            <Users className="size-4" aria-hidden="true" />{isArabic ? "حسابات المندوبين" : "Representative accounts"}
          </button>
          <button type="button" aria-pressed={activeTab === "reports"} onClick={() => setActiveTab("reports")} className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${activeTab === "reports" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>
            <BarChart3 className="size-4" aria-hidden="true" />{isArabic ? "تقارير الأداء" : "Performance reports"}
          </button>
        </nav>
      </header>
      <main className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-6 md:px-6 md:py-8">
        {activeTab === "overview" ? (
          <MedicalRepManagerOverview />
        ) : (
          <>
            <div className="flex items-center gap-2"><Badge variant="secondary">{isArabic ? "نطاق الإدارة" : "Management scope"}</Badge><p className="text-sm text-muted-foreground">{isArabic ? "حسابات المندوبين وتقارير الأداء فقط" : "Representative accounts and performance reports only"}</p></div>
            {activeTab === "accounts" ? <ManageRepsView allowDelete={false} showAccountId /> : <RepPerformanceReport />}
          </>
        )}
      </main>
    </div>
  )
}
