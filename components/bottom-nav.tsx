"use client"

import { Users, Package, ShoppingCart, Bell, MessageSquare, Settings, Wallet, Landmark, BookOpen } from "lucide-react"
import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/language-context"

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
  onOpenManagement?: () => void
}

export function BottomNav({
  activeTab,
  onTabChange,
  variant,
  hasFullPermission = true,
  unreadNotifications = 0,
  unreadMessages = 0,
  onOpenManagement,
}: BottomNavProps) {
  const { t, language } = useLanguage()

  const isManagementTab = ["stats", "reps", "admins", "centers", "advances"].includes(activeTab)

  const adminTabs = [
    { id: "orders", label: t("admin.orders"), icon: Bell },
    ...(hasFullPermission
      ? [
          { id: "products", label: t("admin.draft"), icon: BookOpen },
          { id: "broadcast", label: t("admin.messages"), icon: MessageSquare, badge: unreadMessages },
          { id: "bank_transfers", label: language === "ar" ? "الحوالات" : "Transfers", icon: Landmark },
          { id: "advances", label: t("admin.advances"), icon: Wallet },
          { id: "management", label: language === "ar" ? "الإدارة" : "Management", icon: Settings },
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
    <nav className="fixed bottom-0 left-0 right-0 bg-card/80 backdrop-blur-xl border-t border-border/70 z-50 md:hidden shadow-[0_-10px_32px_-12px_rgba(12,22,51,0.14)] pb-[env(safe-area-inset-bottom)]">
      <div className="flex items-center justify-around h-17 px-2 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive = tab.id === "management" ? isManagementTab : activeTab === tab.id
          const badge = (tab as any).badge || 0

          return (
            <button
              key={tab.id}
              onClick={() => (tab.id === "management" ? onOpenManagement?.() : onTabChange(tab.id))}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 flex-1 min-w-0 h-full transition-all duration-200 px-1 relative active:scale-95",
                isActive ? "text-accent-strong" : "text-muted-foreground hover:text-primary",
              )}
            >
              <div
                className={cn(
                  "relative flex items-center justify-center w-11 h-7.5 rounded-2xl transition-all duration-200",
                  isActive && "bg-accent/18 ring-1 ring-accent/25 shadow-[0_2px_10px_-4px_rgba(0,176,240,0.45)]",
                )}
              >
                <Icon
                  className={cn("w-5 h-5 shrink-0 transition-all", isActive ? "text-accent-strong" : "")}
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
