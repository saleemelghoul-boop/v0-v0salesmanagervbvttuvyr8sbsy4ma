"use client"

import type { LucideIcon } from "lucide-react"
import {
  BarChart3,
  Building2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Goal,
  LayoutGrid,
  Megaphone,
  MessageCircle,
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

const HUB_ITEMS: HubItem[] = [
  { tab: "targets", labelKey: "admin.targets", descriptionKey: "hub.targetsDescription", icon: Target },
  { tab: "stats", labelKey: "admin.stats", descriptionKey: "hub.statsDescription", icon: BarChart3 },
  { tab: "promoters", labelKey: "admin.promoterStats", descriptionKey: "hub.promotersDescription", icon: Megaphone },
  {
    tab: "promoter_whatsapp",
    labelKey: "admin.promoterWhatsApp",
    descriptionKey: "hub.promoterWhatsAppDescription",
    icon: MessageCircle,
  },
  {
    tab: "promoter_targets",
    labelKey: "admin.promoterTargets",
    descriptionKey: "hub.promoterTargetsDescription",
    icon: Goal,
  },
  {
    tab: "promoter_requests",
    labelKey: "admin.promoterRequests",
    descriptionKey: "hub.promoterRequestsDescription",
    icon: ClipboardCheck,
  },
  { tab: "reps", labelKey: "admin.reps", descriptionKey: "hub.repsDescription", icon: Users },
  { tab: "admins", labelKey: "admin.admins", descriptionKey: "hub.adminsDescription", icon: ShieldCheck },
  { tab: "centers", labelKey: "center.adminNav", descriptionKey: "hub.centersDescription", icon: Building2 },
  { tab: "advances", labelKey: "admin.advances", descriptionKey: "hub.advancesDescription", icon: Wallet },
]

export function ManagementHubDialog({ open, onOpenChange, activeTab, onSelect }: ManagementHubDialogProps) {
  const { t, language } = useLanguage()
  const ForwardChevron = language === "ar" ? ChevronLeft : ChevronRight

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
          <div className="mx-auto w-full max-w-4xl">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              {HUB_ITEMS.map((item) => {
                const Icon = item.icon
                const isCurrent = activeTab === item.tab
                return (
                  <button
                    key={item.tab}
                    type="button"
                    onClick={() => onSelect(item.tab)}
                    aria-current={isCurrent ? "true" : undefined}
                    className={cn(
                      "group flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-border bg-card p-4 text-center shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-accent hover:bg-accent-soft/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:flex-row sm:items-center sm:gap-4 sm:p-5 sm:text-start",
                      isCurrent && "border-accent bg-accent-soft/60",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15 transition-colors group-hover:bg-accent/15 group-hover:text-accent-strong",
                        isCurrent && "bg-accent/15 text-accent-strong",
                      )}
                    >
                      <Icon className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 sm:flex-1">
                      <span className="flex items-center justify-center gap-2 sm:justify-start">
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
                      className="hidden h-5 w-5 shrink-0 text-muted-foreground transition-colors group-hover:text-accent-strong sm:block"
                      aria-hidden="true"
                    />
                  </button>
                )
              })}
            </div>

            <section
              aria-labelledby="hub-tools-title"
              className="mt-4 rounded-2xl border-2 border-border bg-card p-4 shadow-sm sm:mt-5 sm:p-5"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3 sm:gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent-strong ring-1 ring-accent/20">
                    <Wrench className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 id="hub-tools-title" className="text-sm font-extrabold text-foreground sm:text-base">
                      {t("hub.toolsTitle")}
                    </h2>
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
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
