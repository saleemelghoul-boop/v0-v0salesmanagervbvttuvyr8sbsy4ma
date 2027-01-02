"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import { BarChart3, LayoutDashboard, LogOut, Moon, Sun, Users } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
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
import { getPromoterKey, getPromoterProfiles, getPromoterVisitStats, type PromoterProfile, type PromoterVisit } from "@/lib/promoter-visits"

type ManagerTab = "overview" | "accounts" | "reports"
interface RepPerformanceData {
  visits: PromoterVisit[]
  profiles: PromoterProfile[]
}

const fetchRepReport = async (): Promise<RepPerformanceData> => {
  const [visits, profiles] = await Promise.all([getPromoterVisitStats(5000), getPromoterProfiles()])
  return { visits, profiles }
}

function RepPerformanceReport() {
  const { language } = useLanguage()
  const isArabic = language === "ar"
  const { data, isLoading, error } = useSWR<RepPerformanceData>(
    "medical-rep-manager-report",
    fetchRepReport,
    { revalidateOnFocus: false, revalidateOnReconnect: false, dedupingInterval: 60000 },
  )

  const report = useMemo(() => {
    const month = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`
    const monthlyCounts = new Map<string, number>()
    for (const visit of data?.visits ?? []) {
      if (visit.visitedAt.startsWith(month)) {
        const key = getPromoterKey(visit)
        monthlyCounts.set(key, (monthlyCounts.get(key) ?? 0) + 1)
      }
    }
    return (data?.profiles ?? [])
      .map((profile) => ({ profile, visits: monthlyCounts.get(profile.key) ?? 0 }))
      .sort((a, b) => b.visits - a.visits || a.profile.name.localeCompare(b.profile.name, isArabic ? "ar" : "en"))
  }, [data, isArabic])

  if (isLoading && !data) {
    return <p className="py-10 text-center text-sm text-muted-foreground">{isArabic ? "جارٍ تحميل التقرير..." : "Loading report..."}</p>
  }
  if (error) {
    return <p role="alert" className="py-10 text-center text-sm text-destructive">{isArabic ? "تعذر تحميل التقرير. حاول التحديث." : "Could not load the report. Try refreshing."}</p>
  }

  return (
    <section className="flex flex-col gap-5" aria-labelledby="rep-report-title">
      <div>
        <h2 id="rep-report-title" className="text-xl font-bold">{isArabic ? "تقرير زيارات الدعاية الطبية" : "Medical rep visit report"}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{isArabic ? "عدد الزيارات المسجلة لكل مندوب خلال الشهر الحالي." : "Visits recorded by each representative this month."}</p>
      </div>
      <Card>
        <CardHeader><CardTitle>{isArabic ? "ملخص الزيارات الشهرية" : "Monthly visit summary"}</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead><tr className="border-b text-start"><th className="p-3">{isArabic ? "مندوب الدعاية" : "Representative"}</th><th className="p-3">{isArabic ? "حالة الحساب" : "Account status"}</th><th className="p-3">{isArabic ? "الزيارات هذا الشهر" : "Visits this month"}</th></tr></thead>
              <tbody>
                {report.length === 0 ? <tr><td colSpan={3} className="p-8 text-center text-muted-foreground">{isArabic ? "لا يوجد مندوبون لعرضهم." : "No representatives to report."}</td></tr> : report.map(({ profile, visits }) => (
                  <tr key={profile.id} className="border-b last:border-0">
                    <td className="p-3 font-semibold">{profile.name}</td>
                    <td className="p-3">{profile.suspended ? (isArabic ? "موقوف" : "Suspended") : (isArabic ? "نشط" : "Active")}</td>
                    <td className="p-3 font-semibold tabular-nums">{visits}</td>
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
              <p className="text-xs text-muted-foreground">{isArabic ? "أدمن مندوبي الدعاية الطبية" : "Medical promotion administrator"}</p>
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
