"use client"

import { useState } from "react"
import useSWR from "swr"
import {
  Activity,
  BarChart3,
  CalendarCheck2,
  Check,
  ChevronDown,
  Clock3,
  MessageSquareText,
  Trophy,
  Users,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import {
  getPromoterActivityLogs,
  getPromoterChatMessages,
  getPromoterProfiles,
  getPromoterVisitStats,
  getPromoterKey,
  markPromoterChatMessageRead,
  type PromoterActivityLog,
  type PromoterChatMessage,
  type PromoterProfile,
  type PromoterVisit,
} from "@/lib/promoter-visits"
import { useLanguage } from "@/lib/language-context"

interface DashboardData {
  visits: PromoterVisit[]
  activities: PromoterActivityLog[]
  unreadMessages: PromoterChatMessage[]
  profiles: PromoterProfile[]
}

const fetchDashboardData = async (): Promise<DashboardData> => {
  const [visits, activities, unreadMessages, profiles] = await Promise.all([
    getPromoterVisitStats(5000),
    getPromoterActivityLogs(5000),
    getPromoterChatMessages({ unreadOnly: true, limit: 5 }),
    getPromoterProfiles(),
  ])
  return { visits, activities, unreadMessages, profiles }
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}

function formatTime(value: string, locale: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(date)
}

function SectionTitle({ icon: Icon, children, badge }: { icon: typeof Activity; children: React.ReactNode; badge?: string }) {
  return (
    <CardHeader className="flex flex-row items-center gap-3 px-4 pb-2 pt-4 sm:px-5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary" aria-hidden="true">
        <Icon className="size-[18px]" />
      </span>
      <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
        <CardTitle className="text-base font-bold sm:text-lg">{children}</CardTitle>
        {badge && <Badge variant="outline" className="shrink-0">{badge}</Badge>}
      </div>
    </CardHeader>
  )
}

export function MedicalRepManagerOverview() {
  const { language } = useLanguage()
  const [markingMessageId, setMarkingMessageId] = useState<string | null>(null)
  const isArabic = language === "ar"
  const locale = isArabic ? "ar" : "en"
  const { data, error, isLoading, mutate } = useSWR<DashboardData>(
    "medical-rep-manager-overview",
    fetchDashboardData,
    { refreshInterval: 30000, revalidateOnFocus: true, dedupingInterval: 15000 },
  )

  const visits = data?.visits ?? []
  const profiles = data?.profiles ?? []
  const activities = data?.activities ?? []
  const now = new Date()
  const today = dateKey(now)
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
  const todayCount = visits.filter((visit) => dateKey(new Date(visit.visitedAt)) === today).length
  const recentActivity = activities.filter((entry) => now.getTime() - new Date(entry.lastActivityAt).getTime() <= 10 * 60 * 1000)
  const activeKeys = new Set(recentActivity.map((entry) => entry.promoterKey))
  const activeCount = profiles.filter((profile) => !profile.suspended && activeKeys.has(profile.key)).length
  const unreadMessages = data?.unreadMessages ?? []

  const markMessageRead = async (messageId: string) => {
    setMarkingMessageId(messageId)
    try {
      await markPromoterChatMessageRead(messageId)
      await mutate((current) => current ? {
        ...current,
        unreadMessages: current.unreadMessages.filter((message) => message.id !== messageId),
      } : current, { revalidate: true })
    } catch {
      toast.error(isArabic ? "تعذر تحديث حالة الرسالة." : "Could not update the message status.")
    } finally {
      setMarkingMessageId(null)
    }
  }

  const week = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - index))
    const key = dateKey(day)
    return {
      key,
      label: new Intl.DateTimeFormat(locale, { weekday: "short" }).format(day),
      count: visits.filter((visit) => dateKey(new Date(visit.visitedAt)) === key).length,
    }
  })
  const maxCount = Math.max(...week.map((day) => day.count), 1)

  const monthlyPerformance = new Map<string, { name: string; count: number }>()
  for (const profile of profiles) {
    monthlyPerformance.set(profile.key, { name: profile.name, count: 0 })
  }
  for (const visit of visits) {
    if (!visit.visitedAt.startsWith(month)) continue
    const key = getPromoterKey(visit)
    const current = monthlyPerformance.get(key)
    if (current) current.count += 1
    else monthlyPerformance.set(key, { name: visit.promoterName, count: 1 })
  }
  const topPerformers = [...monthlyPerformance.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, locale))
    .slice(0, 5)
  const liveActivities = activities.slice(0, 8)

  if (error && !data) {
    return (
      <Card role="alert">
        <CardContent className="p-6 text-center">
          <p className="font-semibold">{isArabic ? "تعذر تحميل لوحة الأداء" : "Could not load the performance dashboard"}</p>
          <p className="mt-1 text-sm text-muted-foreground">{isArabic ? "حاول تحديث الصفحة." : "Try refreshing the page."}</p>
        </CardContent>
      </Card>
    )
  }

  if (isLoading && !data) {
    return <p className="py-12 text-center text-sm text-muted-foreground" aria-live="polite">{isArabic ? "جارٍ تحميل لوحة الأداء..." : "Loading performance dashboard..."}</p>
  }

  return (
    <section className="flex flex-col gap-5" aria-label={isArabic ? "لوحة أداء مندوبي الدعاية الطبية" : "Medical representative dashboard"}>
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <Card className="rounded-2xl shadow-sm">
          <CardContent className="flex min-h-32 items-center justify-between gap-2 p-4 sm:p-5">
            <div>
              <p className="text-3xl font-semibold tabular-nums text-foreground">{todayCount}</p>
              <p className="mt-1 text-sm font-medium leading-snug text-muted-foreground">{isArabic ? "زيارات اليوم" : "Visits today"}</p>
            </div>
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary" aria-hidden="true"><CalendarCheck2 className="size-6" /></span>
          </CardContent>
        </Card>
        <Card className="rounded-2xl shadow-sm">
          <CardContent className="flex min-h-32 items-center justify-between gap-2 p-4 sm:p-5">
            <div>
              <p className="text-3xl font-semibold tabular-nums text-foreground">{activeCount}</p>
              <p className="mt-1 text-sm font-medium leading-snug text-muted-foreground">{isArabic ? "المندوبون النشطون" : "Active representatives"}</p>
            </div>
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-muted text-primary" aria-hidden="true"><Users className="size-6" /></span>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-2xl shadow-sm">
        <SectionTitle icon={BarChart3} badge={isArabic ? "هذا الأسبوع" : "This week"}>{isArabic ? "تحليل الزيارات (آخر 7 أيام)" : "Visit analysis (last 7 days)"}</SectionTitle>
        <CardContent className="px-4 pb-5 pt-4 sm:px-5">
          <div className="grid grid-cols-7 items-end gap-2" role="img" aria-label={isArabic ? "مخطط الزيارات اليومية خلال آخر سبعة أيام" : "Daily visits over the last seven days"}>
            {week.map((day) => (
              <div key={day.key} className="flex min-w-0 flex-col items-center gap-2 text-center">
                <span className="text-xs font-semibold tabular-nums text-muted-foreground">{day.count}</span>
                <div className="flex h-28 w-full items-end justify-center rounded-lg bg-muted/60 p-1">
                  <div className="w-full max-w-8 rounded-md bg-primary" style={{ height: `${Math.max(day.count ? (day.count / maxCount) * 100 : 0, day.count ? 10 : 3)}%` }} />
                </div>
                <span className="truncate text-[11px] text-muted-foreground">{day.label}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl shadow-sm">
        <SectionTitle icon={MessageSquareText}>{isArabic ? "أحدث الرسائل غير المقروءة" : "Latest unread messages"}</SectionTitle>
        <CardContent className="px-4 pb-5 pt-3 sm:px-5">
          {unreadMessages.length ? (
            <ul className="flex flex-col divide-y divide-border">
              {unreadMessages.map((message) => (
                <li key={message.id} className="flex flex-col gap-3 py-3 first:pt-1 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="truncate text-sm font-semibold">{message.promoterName}</p>
                      <time className="shrink-0 text-xs text-muted-foreground" dateTime={message.createdAt}>{formatTime(message.createdAt, locale)}</time>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">{message.text}</p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0 self-start"
                    disabled={markingMessageId === message.id}
                    onClick={() => void markMessageRead(message.id)}
                    aria-label={isArabic ? `تعليم رسالة ${message.promoterName} كمقروءة` : `Mark ${message.promoterName}'s message as read`}
                  >
                    <Check aria-hidden="true" />
                    {markingMessageId === message.id ? (isArabic ? "جارٍ التحديث" : "Updating") : (isArabic ? "تمت القراءة" : "Mark read")}
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-4 text-center text-sm text-muted-foreground">{isArabic ? "لا توجد رسائل غير مقروءة." : "No unread messages."}</p>
          )}
        </CardContent>
      </Card>

      <Card className="rounded-2xl shadow-sm">
        <SectionTitle icon={Activity}>{isArabic ? "آخر النشاطات الحية" : "Recent live activity"}</SectionTitle>
        <CardContent className="px-4 pb-4 pt-2 sm:px-5">
          {liveActivities.length ? (
            <ul className="flex flex-col">
              {liveActivities.map((entry) => (
                <li key={entry.id} className="border-t border-border first:border-0">
                  <details className="group">
                    <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold text-primary" aria-hidden="true">{entry.promoterName.slice(0, 1)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{entry.promoterName}</span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">{isArabic ? "آخر نشاط" : "Last active"} · {formatTime(entry.lastActivityAt, locale)}</span>
                      </span>
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
                    </summary>
                    <div className="ms-12 flex flex-col gap-2 pb-4 text-xs text-muted-foreground">
                      <p className="flex items-center gap-2"><Clock3 className="size-3.5" aria-hidden="true" />{isArabic ? "فتح الصفحة" : "Page opened"}: {formatTime(entry.openedAt, locale)}</p>
                      {entry.submittedAt && <p className="flex items-center gap-2"><CalendarCheck2 className="size-3.5" aria-hidden="true" />{isArabic ? "سجّل زيارة" : "Visit submitted"}: {formatTime(entry.submittedAt, locale)}</p>}
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-5 text-center text-sm text-muted-foreground">{isArabic ? "لا توجد نشاطات حديثة." : "No recent activity."}</p>
          )}
        </CardContent>
      </Card>

      <Card className="rounded-2xl shadow-sm">
        <SectionTitle icon={Trophy}>{isArabic ? "الأعلى أداءً لهذا الشهر" : "Top performers this month"}</SectionTitle>
        <CardContent className="px-4 pb-5 pt-3 sm:px-5">
          {topPerformers.length ? (
            <ol className="flex flex-col gap-2">
              {topPerformers.map((promoter, index) => (
                <li key={promoter.name} className="flex items-center gap-3 rounded-xl bg-muted/50 px-3 py-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold text-primary tabular-nums">{index + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{promoter.name}</span>
                  <span className="shrink-0 text-sm font-bold text-primary tabular-nums">{promoter.count} {isArabic ? "زيارة" : "visits"}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="py-4 text-center text-sm text-muted-foreground">{isArabic ? "لا توجد زيارات مسجلة هذا الشهر." : "No visits recorded this month."}</p>
          )}
        </CardContent>
      </Card>
    </section>
  )
}
