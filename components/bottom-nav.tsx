"use client"

import { Users, Package, ShoppingCart, Bell, TrendingDown, MessageSquare, Settings, Wallet, FileText } from "lucide-react"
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
  | "management"
type SalesRepTab = "orders" | "create-order" | "customers" | "notifications" | "drafts"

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

  const isManagementTab = ["stats", "reps", "products", "admins"].includes(activeTab)

  const adminTabs = [
    { id: "orders", label: t("admin.orders"), icon: Bell },
    ...(hasFullPermission
      ? [
          { id: "broadcast", label: t("admin.messages"), icon: MessageSquare, badge: unreadMessages },
          { id: "targets", label: t("admin.targets"), icon: TrendingDown },
          { id: "advances", label: t("admin.advances"), icon: Wallet },
          { id: "management", label: language === "ar" ? "الإدارة" : "Management", icon: Settings, isDropdown: true },
        ]
      : []),
  ]

  const salesRepTabs = [
    { id: "create-order", label: t("salesRep.newOrder"), icon: ShoppingCart },
    { id: "drafts", label: language === "ar" ? "المسودات" : "Drafts", icon: FileText },
    { id: "orders", label: t("salesRep.myOrders"), icon: Package },
    { id: "customers", label: t("salesRep.customers"), icon: Users },
    { id: "notifications", label: t("salesRep.notifications"), icon: Bell, badge: unreadNotifications },
  ]

  const tabs = variant === "admin" ? adminTabs : salesRepTabs

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-card border-t-2 border-border z-50 md:hidden shadow-2xl">
      <div className="flex items-center justify-around h-16 overflow-x-auto">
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
                      "flex flex-col items-center justify-center gap-1 flex-1 min-w-0 h-full transition-all px-1 relative",
                      isActive ? "text-primary" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon
                      className={cn("w-5 h-5 shrink-0 transition-all", isActive && "fill-primary/30")}
                      strokeWidth={isActive ? 2.5 : 1.5}
                    />
                    <span className="text-[10px] font-semibold truncate max-w-full">{tab.label}</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center" side="top" className="mb-2 w-40">
                  <DropdownMenuItem onClick={() => onTabChange("stats")}>{t("admin.stats")}</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onTabChange("reps")}>{t("admin.reps")}</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onTabChange("products")}>{t("admin.products")}</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onTabChange("admins")}>{t("admin.admins")}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )
          }

          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                "flex flex-col items-center justify-center gap-1 flex-1 min-w-0 h-full transition-all px-1 relative",
                isActive ? "text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <div className="relative">
                <Icon
                  className={cn("w-5 h-5 shrink-0 transition-all", isActive && "fill-primary/30")}
                  strokeWidth={isActive ? 2.5 : 1.5}
                />
                {badge > 0 && (
                  <span className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white shadow-lg border border-white dark:border-slate-900">
                    {badge > 9 ? "9+" : badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-semibold truncate max-w-full">{tab.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
