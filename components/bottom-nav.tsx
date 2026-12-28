"use client"

import { Users, Package, ShoppingCart, Bell, TrendingDown, MessageSquare, Settings, Wallet, Landmark, BookOpen, Building2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/language-context"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

type AdminTab =
  | "orders"
  | "broadcast"
  | "targets"
  | "stats"
  | "reps"
  | "products"
  | "admins"
  | "advances"
  | "bank_transfers"
  | "centers"
  | "management"
type SalesRepTab = "orders" | "create-order" | "customers" | "notifications" | "bank-transfers"

interface BottomNavProps {
  activeTab: string
  onTabChange: (tab: string) => void
  variant: "admin" | "sales-rep"
  hasFullPermission?: boolean
  unreadNotifications?: number
  unreadMessages?: number
}

export function BottomNav({
  activeTab,
  onTabChange,
  variant,
  hasFullPermission = true,
  unreadNotifications = 0,
  unreadMessages = 0,
}: BottomNavProps) {
  const { t, language } = useLanguage()

  const isManagementTab = ["stats", "reps", "admins", "bank_transfers", "centers"].includes(activeTab)

  const adminTabs = [
    { id: "orders", label: t("admin.orders"), icon: Bell },
    ...(hasFullPermission
      ? [
          { id: "products", label: t("admin.draft"), icon: BookOpen },
          { id: "broadcast", label: t("admin.messages"), icon: MessageSquare, badge: unreadMessages },
          { id: "bank_transfers", label: language === "ar" ? "الحوالات" : "Transfers", icon: Landmark },
          { id: "advances", label: t("admin.advances"), icon: Wallet },
          { id: "management", label: language === "ar" ? "الإدارة" : "Management", icon: Settings, isDropdown: true },
        ]
      : []),
  ]

  const salesRepTabs = [
    { id: "create-order", label: t("salesRep.newOrder"), icon: ShoppingCart },
    { id: "orders", label: t("salesRep.myOrders"), icon: Package },
    { id: "bank-transfers", label: language === "ar" ? "الحوالات" : "Transfers", icon: Landmark },
    { id: "customers", label: t("salesRep.customers"), icon: Users },
    { id: "notifications", label: t("salesRep.notifications"), icon: Bell, badge: unreadNotifications },
  ]

  const tabs = variant === "admin" ? adminTabs : salesRepTabs

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-card/95 backdrop-blur-md border-t border-slate-200/80 dark:border-border z-50 md:hidden shadow-[0_-4px_20px_rgba(30,39,133,0.06)]">
      <div className="flex items-center justify-around h-16 px-1.5 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive = tab.id === "management" ? isManagementTab : activeTab === tab.id
          const badge = (tab as any).badge || 0
          const isDropdown = (tab as any).isDropdown

          if (isDropdown) {
            return (
              <DropdownMenu key={tab.id}>
                <DropdownMenuTrigger asChild>
                  <button
                    className={cn(
                      "flex flex-col items-center justify-center gap-0.5 flex-1 min-w-0 h-full transition-all px-1 relative",
                      isActive ? "text-[#1E2785] dark:text-sky-300" : "text-slate-500 hover:text-[#1E2785]",
                    )}
                  >
                    <div
                      className={cn(
                        "flex items-center justify-center w-11 h-7 rounded-xl transition-colors",
                        isActive && "bg-[#00AEEF]/10",
                      )}
                    >
                      <Icon
                        className={cn("w-5 h-5 shrink-0 transition-all", isActive ? "text-[#1E2785] dark:text-sky-300" : "")}
                        strokeWidth={isActive ? 2.4 : 1.7}
                      />
                    </div>
                    <span className={cn("text-[10px] truncate max-w-full", isActive ? "font-bold" : "font-medium")}>
                      {tab.label}
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center" side="top" className="mb-2 w-40 rounded-xl border-slate-200/80">
                  <DropdownMenuItem onClick={() => onTabChange("targets")}>{t("admin.targets")}</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onTabChange("stats")}>{t("admin.stats")}</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onTabChange("reps")}>{t("admin.reps")}</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onTabChange("admins")}>{t("admin.admins")}</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onTabChange("centers")}>
                    <Building2 className="ml-2 h-4 w-4" aria-hidden="true" />
                    {t("center.adminNav")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )
          }

          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 flex-1 min-w-0 h-full transition-all px-1 relative",
                isActive ? "text-[#1E2785] dark:text-sky-300" : "text-slate-500 hover:text-[#1E2785]",
              )}
            >
              <div
                className={cn(
                  "relative flex items-center justify-center w-11 h-7 rounded-xl transition-colors",
                  isActive && "bg-[#00AEEF]/10",
                )}
              >
                <Icon
                  className={cn("w-5 h-5 shrink-0 transition-all", isActive ? "text-[#1E2785] dark:text-sky-300" : "")}
                  strokeWidth={isActive ? 2.4 : 1.7}
                />
                {badge > 0 && (
                  <span className="absolute -top-1.5 -right-0.5 flex h-4.5 min-w-4.5 px-1 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white shadow-sm ring-2 ring-white dark:ring-slate-900">
                    {badge > 9 ? "9+" : badge}
                  </span>
                )}
              </div>
              <span className={cn("text-[10px] truncate max-w-full", isActive ? "font-bold" : "font-medium")}>
                {tab.label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
