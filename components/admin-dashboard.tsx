"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { LanguageSwitcher } from "@/components/ui/language-switcher"
import { LogOut, Bell, Moon, Sun, MessageSquare, TrendingDown, Settings, CreditCard, BookOpen } from "lucide-react"
import { ManageRepsView } from "@/components/admin/manage-reps-view"
import { ManageProductsView } from "@/components/admin/manage-products-view"
import { OrdersManagementView } from "@/components/admin/orders-management-view"
import { ManageAdminsView } from "@/components/admin/manage-admins-view"
import { SalesRepsStats } from "@/components/admin/sales-reps-stats"
import { BroadcastMessage } from "@/components/admin/broadcast-message"
import { ManageTargetDeductionsView } from "@/components/admin/manage-target-deductions-view"
import { ManageAdvancesView } from "@/components/admin/manage-advances-view"
import { ManageBankTransfersView } from "@/components/admin/manage-bank-transfers-view"
import { ManageDentalCentersView } from "@/components/admin/manage-dental-centers-view"
import { AdminNotificationsCenterView } from "@/components/admin/notifications-center-view"
import { useNotifications } from "@/hooks/use-notifications"
import { PromoterVisitsStats } from "@/components/admin/promoter-visits-stats"
import { PromoterWhatsAppView } from "@/components/admin/promoter-whatsapp-view"
import { PromoterTargetsView } from "@/components/admin/promoter-targets-view"
import { PromoterRequestsView } from "@/components/admin/promoter-requests-view"
import { ManagementHubDialog, type ManagementHubTab } from "@/components/admin/management-hub-dialog"
import { NotificationActivationBanner, NotificationToggleButton } from "@/components/notification-toggle-button"
import { useTheme } from "next-themes"
import { BottomNav } from "@/components/bottom-nav"
import { ForamenLogo } from "@/components/brand/foramen-logo"
import { TopDateTimeBar } from "@/components/top-date-time-bar"
import { useLanguage } from "@/lib/language-context"
import { useTabHistory } from "@/lib/history-navigation"

type AdminTab =
  | "reps"
  | "products"
  | "orders"
  | "admins"
  | "stats"
  | "promoters"
  | "promoter_whatsapp"
  | "promoter_targets"
  | "promoter_requests"
  | "broadcast"
  | "targets"
  | "advances"
  | "bank_transfers"
  | "centers"
  | "management"
  | "notifications"

const ADMIN_TABS: AdminTab[] = [
  "orders",
  "notifications",
  "products",
  "broadcast",
  "targets",
  "bank_transfers",
  "stats",
  "promoters",
  "promoter_whatsapp",
  "promoter_targets",
  "promoter_requests",
  "reps",
  "admins",
  "centers",
  "advances",
]

function BrandedFooter() {
  return (
    <footer className="hidden md:block py-4 text-center text-xs text-muted-foreground border-t border-border bg-card/50">
      <p className="font-medium">Developed & Powered by: Salim Alghoul © 2026</p>
    </footer>
  )
}

export function AdminDashboard() {
  const { user, logout, checkUserStatus } = useAuth()
  const [activeTab, setActiveTabState] = useState<AdminTab>("orders")
  const [isHubOpen, setIsHubOpen] = useState(false)
  const { theme, setTheme } = useTheme()
  const { t, language } = useLanguage()
  const { unreadCount } = useNotifications(user?.id ?? "")

  const hasFullPermission = user?.role === "admin" && (user?.admin_permission === "full" || !user?.admin_permission)
  const allowedTabs = hasFullPermission ? ADMIN_TABS : (["orders", "notifications"] as AdminTab[])
  const { navigateToTab } = useTabHistory<AdminTab>({
    variant: "admin",
    scope: user?.id ?? null,
    tabs: allowedTabs,
    rootTab: "orders",
    activeTab,
    setActiveTab: setActiveTabState,
    exitHint: t("nav.exitHint"),
  })

  const isManagementTab = [
    "stats",
    "promoters",
    "promoter_whatsapp",
    "promoter_targets",
    "promoter_requests",
    "reps",
    "admins",
    "centers",
    "advances",
  ].includes(activeTab)

  const handleHubSelect = (tab: ManagementHubTab) => {
    setIsHubOpen(false)
    navigateToTab(tab)
  }

  // Check user status periodically - removed from dependency array to prevent infinite loops
  useEffect(() => {
    const interval = setInterval(() => {
      checkUserStatus()
    }, 60000) // Check every 60 seconds instead of 30
    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <TopDateTimeBar />
      <header className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur-md supports-[backdrop-filter]:bg-card/80 shadow-lg">
        <div className="flex h-16 items-center justify-between px-4 md:px-6 max-w-7xl mx-auto">
          <div className="flex min-w-0 items-center gap-3">
            <ForamenLogo className="h-9 w-auto shrink-0 sm:h-11" priority />
            <span className="hidden h-9 w-px shrink-0 bg-border sm:block" aria-hidden="true" />
            <div className="hidden min-w-0 sm:block">
              <h1 className="truncate text-base font-bold tracking-tight text-primary sm:text-lg">
                {t("admin.welcome")} {user?.full_name || user?.username}
              </h1>
              <p className="truncate text-xs text-muted-foreground">{t("admin.dashboard")}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <NotificationToggleButton />
            <LanguageSwitcher />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="rounded-full hover:bg-accent/10"
            >
              <Sun
                className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0"
                strokeWidth={1.5}
              />
              <Moon
                className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100"
                strokeWidth={1.5}
              />
              <span className="sr-only">{t("admin.toggleTheme")}</span>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={logout}
              className="rounded-full hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="h-5 w-5" strokeWidth={1.5} />
            </Button>
          </div>
        </div>
      </header>

      <div className="border-b border-border bg-card/50 hidden md:block">
        <div className="flex overflow-x-auto max-w-7xl mx-auto">
          <button
            onClick={() => navigateToTab("orders")}
            className={`flex flex-1 items-center justify-center gap-2 border-b-2 px-6 py-4 text-sm font-semibold transition-all ${
              activeTab === "orders"
                ? "border-accent bg-accent/10 text-accent-strong"
                : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/30"
            }`}
          >
            <Bell className="h-5 w-5" strokeWidth={1.5} />
            <span className="hidden sm:inline">{t("admin.orders")}</span>
          </button>
          <button
            type="button"
            onClick={() => navigateToTab("notifications")}
            aria-current={activeTab === "notifications" ? "page" : undefined}
            aria-label={language === "ar" ? "مركز الإشعارات" : "Notifications center"}
            className={`relative flex flex-1 items-center justify-center gap-2 border-b-2 px-6 py-4 text-sm font-semibold transition-all ${
              activeTab === "notifications"
                ? "border-accent bg-accent/10 text-accent-strong"
                : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/30"
            }`}
          >
            <Bell className="h-5 w-5" strokeWidth={1.5} />
            <span className="hidden sm:inline">{language === "ar" ? "الإشعارات" : "Notifications"}</span>
            {unreadCount > 0 && (
              <span className="absolute top-2 end-2 flex min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-5 text-destructive-foreground">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>
          {hasFullPermission && (
            <>
              <button
                onClick={() => navigateToTab("products")}
                aria-current={activeTab === "products" ? "page" : undefined}
                className={`flex flex-1 items-center justify-center gap-2 border-b-2 px-6 py-4 text-sm font-semibold transition-all ${
                  activeTab === "products"
                    ? "border-accent bg-accent/10 text-accent-strong"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/30"
                }`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-lg transition-colors ${
                    activeTab === "products"
                      ? "bg-accent/15 text-accent-strong"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  <BookOpen className="h-4 w-4" strokeWidth={1.75} />
                </span>
                <span className="hidden sm:inline">{t("admin.draft")}</span>
              </button>
              <button
                onClick={() => navigateToTab("broadcast")}
                className={`flex flex-1 items-center justify-center gap-2 border-b-2 px-6 py-4 text-sm font-semibold transition-all ${
                  activeTab === "broadcast"
                    ? "border-accent bg-accent/10 text-accent-strong"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/30"
                }`}
              >
                <MessageSquare className="h-5 w-5" strokeWidth={1.5} />
                <span className="hidden sm:inline">{t("admin.messages")}</span>
              </button>
              <button
                onClick={() => navigateToTab("targets")}
                className={`flex flex-1 items-center justify-center gap-2 border-b-2 px-6 py-4 text-sm font-semibold transition-all ${
                  activeTab === "targets"
                    ? "border-accent bg-accent/10 text-accent-strong"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/30"
                }`}
              >
                <TrendingDown className="h-5 w-5" strokeWidth={1.5} />
                <span className="hidden sm:inline">{t("admin.targets")}</span>
              </button>
              <button
                onClick={() => navigateToTab("bank_transfers")}
                className={`flex flex-1 items-center justify-center gap-2 border-b-2 px-6 py-4 text-sm font-semibold transition-all ${
                  activeTab === "bank_transfers"
                    ? "border-accent bg-accent/10 text-accent-strong"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/30"
                }`}
              >
                <CreditCard className="h-5 w-5" strokeWidth={1.5} />
                <span className="hidden sm:inline">{language === "ar" ? "الحوالات المصرفية" : "Bank Transfers"}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsHubOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={isHubOpen}
                className={`flex flex-1 items-center justify-center gap-2 border-b-2 px-6 py-4 text-sm font-semibold transition-all ${
                  isManagementTab
                    ? "border-accent bg-accent/10 text-accent-strong"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/30"
                }`}
              >
                <Settings className="h-5 w-5" strokeWidth={1.5} />
                <span className="hidden sm:inline">{language === "ar" ? "مركز الإدارة" : "Management Hub"}</span>
              </button>
            </>
          )}
        </div>
      </div>

      <main className="px-4 py-6 md:px-6 md:py-8 max-w-7xl mx-auto">
        <NotificationActivationBanner />
        {activeTab === "orders" && <OrdersManagementView />}
        {activeTab === "notifications" && <AdminNotificationsCenterView />}
        {activeTab === "broadcast" && hasFullPermission && <BroadcastMessage />}
        {activeTab === "targets" && hasFullPermission && <ManageTargetDeductionsView />}
        {activeTab === "advances" && hasFullPermission && <ManageAdvancesView />}
        {activeTab === "bank_transfers" && hasFullPermission && <ManageBankTransfersView />}
        {activeTab === "stats" && hasFullPermission && <SalesRepsStats />}
        {activeTab === "promoters" && hasFullPermission && <PromoterVisitsStats />}
        {activeTab === "promoter_whatsapp" && hasFullPermission && <PromoterWhatsAppView />}
        {activeTab === "promoter_targets" && hasFullPermission && <PromoterTargetsView />}
        {activeTab === "promoter_requests" && hasFullPermission && <PromoterRequestsView />}
        {activeTab === "reps" && hasFullPermission && <ManageRepsView />}
        {activeTab === "products" && hasFullPermission && <ManageProductsView />}
        {activeTab === "admins" && hasFullPermission && <ManageAdminsView />}
        {activeTab === "centers" && hasFullPermission && <ManageDentalCentersView />}
      </main>

      <BrandedFooter />

      <BottomNav
        activeTab={activeTab}
        onTabChange={(tab) => navigateToTab(tab as AdminTab)}
        onOpenManagement={() => setIsHubOpen(true)}
        variant="admin"
        hasFullPermission={hasFullPermission}
        unreadNotifications={unreadCount}
      />

      {hasFullPermission && (
        <ManagementHubDialog
          open={isHubOpen}
          onOpenChange={setIsHubOpen}
          activeTab={activeTab}
          onSelect={handleHubSelect}
        />
      )}
    </div>
  )
}
