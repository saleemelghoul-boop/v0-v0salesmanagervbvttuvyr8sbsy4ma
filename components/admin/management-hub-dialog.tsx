"use client"

import { useEffect, useRef } from "react"
import type { LucideIcon } from "lucide-react"
import {
  BarChart3,
  BookOpen,
  Building2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Goal,
  LayoutGrid,
  Megaphone,
  MessageCircle,
  MessageSquare,
  ShieldCheck,
  Target,
  Users,
  Wallet,
  Wrench,
  X,
} from "lucide-react"
import { useLanguage } from "@/lib/language-context"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { DownloadReportButton } from "@/components/admin/download-report-button"
import { InstallAppButton } from "@/components/admin/install-app-button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export type ManagementHubTab =
  | "targets"
  | "stats"
  | "promoters"
  | "promoter_whatsapp"
  | "promoter_targets"
  | "promoter_requests"
  | "reps"
  | "admins"
  | "centers"
  | "advances"
  | "products"
  | "broadcast"

interface ManagementHubDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  activeTab?: string
  onSelect: (tab: ManagementHubTab) => void
}

interface HubItem {
  tab: ManagementHubTab
  labelKey: string
  descriptionKey: string
  icon: LucideIcon
}

const HUB_HISTORY_MARKER = "__managementHubReturn"

function hasHubHistoryMarker(state: unknown): state is Record<string, unknown> {
  return state !== null && typeof state === "object" && (state as Record<string, unknown>)[HUB_HISTORY_MARKER] === true
}

function clearHubHistoryMarker(state: unknown) {
  if (state === null || typeof state !== "object") return state
  const nextState = { ...(state as Record<string, unknown>) }
  delete nextState[HUB_HISTORY_MARKER]
  return nextState
}

interface HubGroup {
  id: string
  titleAr: string
  titleEn: string
  sectionClass: string
  headingClass: string
  dotClass: string
  cardHoverClass: string
  currentCardClass: string
  iconClass: string
  currentIconClass: string
  chevronClass: string
  items: HubItem[]
}

const HUB_GROUPS: HubGroup[] = [
  {
    id: "promotion",
    titleAr: "قسم الدعاية",
    titleEn: "Promotion",
    sectionClass: "border-sky-500/20 bg-sky-500/[0.025]",
    headingClass: "text-sky-700 dark:text-sky-300",
    dotClass: "bg-sky-500",
    cardHoverClass: "hover:border-sky-500/35 hover:bg-sky-500/[0.04]",
    currentCardClass: "border-sky-500/45 bg-sky-500/[0.07]",
    iconClass: "bg-sky-500/10 text-sky-700 ring-sky-500/20 group-hover:bg-sky-500/15 dark:text-sky-300",
    currentIconClass: "bg-sky-500/20 text-sky-800 dark:text-sky-200",
    chevronClass: "group-hover:text-sky-700 dark:group-hover:text-sky-300",
    items: [
      { tab: "promoters", labelKey: "admin.promoterStats", descriptionKey: "hub.promotersDescription", icon: Megaphone },
      { tab: "promoter_targets", labelKey: "admin.promoterTargets", descriptionKey: "hub.promoterTargetsDescription", icon: Goal },
      { tab: "promoter_whatsapp", labelKey: "admin.promoterWhatsApp", descriptionKey: "hub.promoterWhatsAppDescription", icon: MessageCircle },
      { tab: "promoter_requests", labelKey: "admin.promoterRequests", descriptionKey: "hub.promoterRequestsDescription", icon: ClipboardCheck },
    ],
  },
  {
    id: "sales",
    titleAr: "قسم المبيعات",
    titleEn: "Sales",
    sectionClass: "border-emerald-500/20 bg-emerald-500/[0.025]",
    headingClass: "text-emerald-700 dark:text-emerald-300",
    dotClass: "bg-emerald-500",
    cardHoverClass: "hover:border-emerald-500/35 hover:bg-emerald-500/[0.04]",
    currentCardClass: "border-emerald-500/45 bg-emerald-500/[0.07]",
    iconClass: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 group-hover:bg-emerald-500/15 dark:text-emerald-300",
    currentIconClass: "bg-emerald-500/20 text-emerald-800 dark:text-emerald-200",
    chevronClass: "group-hover:text-emerald-700 dark:group-hover:text-emerald-300",
    items: [
      { tab: "stats", labelKey: "admin.stats", descriptionKey: "hub.statsDescription", icon: BarChart3 },
      { tab: "targets", labelKey: "admin.targets", descriptionKey: "hub.targetsDescription", icon: Target },
      { tab: "reps", labelKey: "admin.reps", descriptionKey: "hub.repsDescription", icon: Users },
      { tab: "products", labelKey: "admin.draft", descriptionKey: "hub.draftDescription", icon: BookOpen },
      { tab: "advances", labelKey: "admin.advances", descriptionKey: "hub.advancesDescription", icon: Wallet },
    ],
  },
  {
    id: "system",
    titleAr: "النظام والإدارة",
    titleEn: "System & administration",
    sectionClass: "border-violet-500/20 bg-violet-500/[0.025]",
    headingClass: "text-violet-700 dark:text-violet-300",
    dotClass: "bg-violet-500",
    cardHoverClass: "hover:border-violet-500/35 hover:bg-violet-500/[0.04]",
    currentCardClass: "border-violet-500/45 bg-violet-500/[0.07]",
    iconClass: "bg-violet-500/10 text-violet-700 ring-violet-500/20 group-hover:bg-violet-500/15 dark:text-violet-300",
    currentIconClass: "bg-violet-500/20 text-violet-800 dark:text-violet-200",
    chevronClass: "group-hover:text-violet-700 dark:group-hover:text-violet-300",
    items: [
      { tab: "broadcast", labelKey: "admin.messages", descriptionKey: "hub.messagesDescription", icon: MessageSquare },
      { tab: "admins", labelKey: "admin.admins", descriptionKey: "hub.adminsDescription", icon: ShieldCheck },
      { tab: "centers", labelKey: "center.adminNav", descriptionKey: "hub.centersDescription", icon: Building2 },
    ],
  },
]

export function ManagementHubDialog({ open, onOpenChange, activeTab, onSelect }: ManagementHubDialogProps) {
  const { t, language } = useLanguage()
  const ForwardChevron = language === "ar" ? ChevronLeft : ChevronRight
  const openRef = useRef(open)
  const onOpenChangeRef = useRef(onOpenChange)
  const returningToHubRef = useRef(false)

  openRef.current = open
  onOpenChangeRef.current = onOpenChange

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      if (hasHubHistoryMarker(event.state)) {
        returningToHubRef.current = true
        if (!openRef.current) onOpenChangeRef.current(true)
        return
      }

      if (returningToHubRef.current) {
        returningToHubRef.current = false
        if (openRef.current) onOpenChangeRef.current(false)
      }
    }

    window.addEventListener("popstate", handlePopState)
    return () => window.removeEventListener("popstate", handlePopState)
  }, [])

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      const currentState = window.history.state
      if (hasHubHistoryMarker(currentState)) {
        window.history.replaceState(clearHubHistoryMarker(currentState), "", window.location.href)
      }
      returningToHubRef.current = false
    }
    onOpenChangeRef.current(nextOpen)
  }

  const handleSelect = (tab: ManagementHubTab) => {
    const stateWithoutMarker = clearHubHistoryMarker(window.history.state)
    const returnState =
      stateWithoutMarker !== null && typeof stateWithoutMarker === "object"
        ? { ...(stateWithoutMarker as Record<string, unknown>), [HUB_HISTORY_MARKER]: true }
        : { [HUB_HISTORY_MARKER]: true }

    window.history.pushState(returnState, "", window.location.href)
    if (activeTab === tab) {
      window.history.pushState(stateWithoutMarker, "", window.location.href)
    }
    onSelect(tab)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="top-0 left-0 z-[60] flex h-[100dvh] max-h-none w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 p-0 sm:max-w-none"
      >
        <DialogHeader className="relative flex-row items-center gap-3 border-b border-border bg-card px-4 py-4 text-start sm:gap-4 sm:px-6 sm:py-5 sm:text-start md:px-10">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md sm:h-12 sm:w-12">
            <LayoutGrid className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={2} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-base font-extrabold sm:text-xl">{t("hub.title")}</DialogTitle>
            <DialogDescription className="mt-1 text-xs sm:text-sm">{t("hub.description")}</DialogDescription>
          </div>
          <DialogClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="shrink-0 rounded-full"
              aria-label={t("hub.close")}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </Button>
          </DialogClose>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto bg-background px-4 py-5 sm:px-6 sm:py-8 md:px-10">
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 sm:gap-6">
            {HUB_GROUPS.map((group) => (
              <section
                key={group.id}
                aria-labelledby={`hub-${group.id}-title`}
                className={cn("rounded-2xl border p-4 sm:p-5", group.sectionClass)}
              >
                <h2
                  id={`hub-${group.id}-title`}
                  className={cn("mb-4 flex items-center gap-2 text-sm font-extrabold sm:text-base", group.headingClass)}
                >
                  <span className={cn("size-2.5 rounded-full", group.dotClass)} aria-hidden="true" />
                  {language === "ar" ? group.titleAr : group.titleEn}
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {group.items.map((item) => {
                    const Icon = item.icon
                    const isCurrent = activeTab === item.tab
                    return (
                      <button
                        key={item.tab}
                        type="button"
                        onClick={() => handleSelect(item.tab)}
                        aria-current={isCurrent ? "true" : undefined}
                        className={cn(
                          "group flex min-w-0 items-center gap-3 rounded-2xl border-2 border-border bg-card p-3 text-start shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:gap-4 sm:p-4",
                          group.cardHoverClass,
                          isCurrent && group.currentCardClass,
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-12 shrink-0 items-center justify-center rounded-2xl ring-1 transition-colors sm:size-14",
                            group.iconClass,
                            isCurrent && group.currentIconClass,
                          )}
                        >
                          <Icon className="size-6 sm:size-7" strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="text-sm font-extrabold leading-snug text-foreground sm:text-base">
                              {t(item.labelKey)}
                            </span>
                            {isCurrent && (
                              <span className="shrink-0 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold text-accent-strong">
                                {t("hub.current")}
                              </span>
                            )}
                          </span>
                          <span className="mt-1 block text-xs font-medium leading-relaxed text-muted-foreground">
                            {t(item.descriptionKey)}
                          </span>
                        </span>
                        <ForwardChevron
                          className={cn("hidden size-5 shrink-0 text-muted-foreground transition-colors sm:block", group.chevronClass)}
                          aria-hidden="true"
                        />
                      </button>
                    )
                  })}
                </div>
                {group.id === "system" && (
                  <section
                    aria-labelledby="hub-tools-title"
                    className="mt-4 rounded-2xl border-2 border-border bg-card p-4 shadow-sm sm:mt-5 sm:p-5"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3 sm:gap-4">
                        <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-2xl ring-1", group.iconClass)}>
                          <Wrench className="size-6" strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <h3 id="hub-tools-title" className="text-sm font-extrabold text-foreground sm:text-base">
                            {t("hub.toolsTitle")}
                          </h3>
                          <p className="mt-0.5 text-pretty text-xs font-medium leading-relaxed text-muted-foreground">
                            {t("hub.toolsDescription")}
                          </p>
                        </div>
                      </div>
                      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                        <InstallAppButton className="w-full sm:w-auto" />
                        <DownloadReportButton className="w-full sm:w-auto" />
                      </div>
                    </div>
                  </section>
                )}
              </section>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
