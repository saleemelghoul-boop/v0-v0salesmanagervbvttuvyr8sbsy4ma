"use client"

import { useState, useEffect, Suspense } from "react"
import { lazyWithRetry } from "@/lib/chunk-load-error"
import { useAuth } from "@/lib/auth-context"
import { useLanguage } from "@/lib/language-context"
import { Button } from "@/components/ui/button"
import { LanguageSwitcher } from "@/components/ui/language-switcher"
import { LogOut, Users, ShoppingCart, Package, Bell, Moon, Sun, CreditCard } from "lucide-react"
import { useNotifications } from "@/hooks/use-notifications"
import { useTheme } from "next-themes"
import { BroadcastMessageDisplay } from "@/components/broadcast-message-display"
import { BottomNav } from "@/components/bottom-nav"
import { ForamenLogo } from "@/components/brand/foramen-logo"
import { useTabHistory } from "@/lib/history-navigation"

// Lazy load heavy components
const ManageCustomersView = lazyWithRetry(() => import("@/components/sales-rep/manage-customers-view").then(mod => ({ default: mod.ManageCustomersView })))
const CreateOrderView = lazyWithRetry(() => import("@/components/sales-rep/create-order-view").then(mod => ({ default: mod.CreateOrderView })))
const MyOrdersView = lazyWithRetry(() => import("@/components/sales-rep/my-orders-view").then(mod => ({ default: mod.MyOrdersView })))
const NotificationsView = lazyWithRetry(() => import("@/components/sales-rep/notifications-view").then(mod => ({ default: mod.NotificationsView })))
const TargetSummaryView = lazyWithRetry(() => import("@/components/sales-rep/target-summary-view").then(mod => ({ default: mod.TargetSummaryView })))
const BankTransfersView = lazyWithRetry(() => import("@/components/sales-rep/bank-transfers-view").then(mod => ({ default: mod.BankTransfersView })))

// Loading skeleton component
function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-20 bg-muted rounded-lg animate-pulse" />
      <div className="h-32 bg-muted rounded-lg animate-pulse" />
    </div>
  )
}

type SalesRepTab = "orders" | "create-order" | "customers" | "notifications" | "bank-transfers"

const SALES_REP_TABS: SalesRepTab[] = ["create-order", "orders", "customers", "bank-transfers", "notifications"]

function BrandedFooter() {
  return (
    <footer className="hidden md:block py-4 text-center text-xs text-muted-foreground border-t border-border bg-card/50">
      <p className="font-medium">Developed & Powered by: Salim Alghoul © 2026</p>
    </footer>
  )
}

export function SalesRepDashboard() {
  const { user, logout, checkUserStatus } = useAuth()
  const { t } = useLanguage()
  const [activeTab, setActiveTabState] = useState<SalesRepTab>("create-order")
  const { unreadCount, unreadMessages } = useNotifications(user?.id || "")
  const { theme, setTheme } = useTheme()
  const { navigateToTab } = useTabHistory<SalesRepTab>({
    variant: "sales-rep",
    scope: user?.id ?? null,
    tabs: SALES_REP_TABS,
    rootTab: "create-order",
    activeTab,
    setActiveTab: setActiveTabState,
    exitHint: t("nav.exitHint"),
  })

  // Check user status periodically - removed from dependency array to prevent infinite loops
  useEffect(() => {
    const interval = setInterval(() => {
      checkUserStatus()
    }, 60000) // Check every 60 seconds
    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const requestPush = async () => {
      if ("Notification" in window && Notification.permission === "default") {
        const permission = await Notification.requestPermission()
        if (permission === "granted") {
          localStorage.setItem("pushEnabled", "true")
        }
      }
    }
    requestPush()
  }, [])

  useEffect(() => {
    const handleCreateOrderForCustomer = (event: Event) => {
      navigateToTab("create-order")
      const customEvent = event as CustomEvent
      if (customEvent.detail) {
        sessionStorage.setItem("selectedCustomerId", customEvent.detail.id)
        if (customEvent.detail.openDraftCatalog) {
          sessionStorage.setItem("openDraftCatalog", "1")
        } else {
          sessionStorage.removeItem("openDraftCatalog")
        }
      }
    }

    window.addEventListener("createOrderForCustomer", handleCreateOrderForCustomer)
    return () => window.removeEventListener("createOrderForCustomer", handleCreateOrderForCustomer)
  }, [navigateToTab])

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <header className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur-md supports-[backdrop-filter]:bg-card/80 shadow-lg">
        <div className="flex h-16 items-center justify-between px-4 md:px-6 max-w-7xl mx-auto">
          <div className="flex min-w-0 items-center gap-3">
            <ForamenLogo className="h-9 w-auto shrink-0 sm:h-11" priority />
            <span className="hidden h-9 w-px shrink-0 bg-border sm:block" aria-hidden="true" />
            <div className="hidden min-w-0 sm:block">
              <h1 className="truncate text-base font-bold tracking-tight text-primary sm:text-lg">
                {user?.full_name || t("app.title")}
              </h1>
              <p className="truncate text-xs text-muted-foreground">
                {user?.full_name ? t("nav.salesRep") : "Sales Rep"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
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
              <span className="sr-only">Toggle theme</span>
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

        <div className="hidden md:flex items-center justify-between px-4 md:px-6 border-t border-border bg-card/50">
          <div className="flex gap-1 overflow-x-auto max-w-full">
            {[
              { id: "create-order", label: t("nav.create"), icon: ShoppingCart },
              { id: "orders", label: t("nav.orders"), icon: Package },
              { id: "customers", label: t("nav.customers"), icon: Users },
              { id: "bank-transfers", label: "الحوالات", icon: CreditCard },
              { id: "notifications", label: t("nav.notifications"), icon: Bell },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => navigateToTab(id as SalesRepTab)}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-all whitespace-nowrap ${
                  activeTab === id
                    ? "border-accent bg-accent/10 text-accent-strong"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/30"
                }`}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" strokeWidth={activeTab === id ? 2.5 : 1.5} />
                  {id === "notifications" && unreadCount > 0 && (
                    <span className="absolute -top-2 -right-2 flex h-5 w-5 rounded-full bg-red-500 text-[10px] font-bold text-white items-center justify-center shadow-lg border border-white dark:border-slate-900" />
                  )}
                </div>
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Navigation */}
        <div className="md:hidden flex items-center gap-1 px-2 py-2 border-t border-border bg-card/50 overflow-x-auto">
          {[
            { id: "create-order", label: t("nav.create"), icon: ShoppingCart },
            { id: "orders", label: t("nav.orders"), icon: Package },
            { id: "customers", label: t("nav.customers"), icon: Users },
            { id: "bank-transfers", label: "الحوالات", icon: CreditCard },
            { id: "notifications", label: t("nav.notifications"), icon: Bell },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => navigateToTab(id as SalesRepTab)}
              className={`flex flex-col items-center gap-1 px-3 py-2 text-xs font-semibold border-b-2 transition-all whitespace-nowrap ${
                activeTab === id
                  ? "border-primary text-primary bg-primary/5"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <div className="relative">
                <Icon className="h-4 w-4" strokeWidth={activeTab === id ? 2.5 : 1.5} />
                {id === "notifications" && unreadCount > 0 && (
                  <span className="absolute -top-2 -right-2 flex h-4 w-4 rounded-full bg-red-500 text-[9px] font-bold text-white items-center justify-center shadow-lg border border-white dark:border-slate-900" />
                )}
              </div>
              <span className="text-[10px]">{label}</span>
            </button>
          ))}
        </div>
      </header>

      <main className="px-4 py-6 md:px-6 md:py-8 max-w-7xl mx-auto">
        <BroadcastMessageDisplay userId={user?.id || ""} />

        {user?.id && (
          <Suspense fallback={<LoadingSkeleton />}>
            <TargetSummaryView userId={user.id} />
          </Suspense>
        )}

        {activeTab === "create-order" && (
          <Suspense fallback={<LoadingSkeleton />}>
            <CreateOrderView />
          </Suspense>
        )}

        {activeTab === "orders" && (
          <Suspense fallback={<LoadingSkeleton />}>
            <MyOrdersView />
          </Suspense>
        )}

        {activeTab === "customers" && (
          <Suspense fallback={<LoadingSkeleton />}>
            <ManageCustomersView />
          </Suspense>
        )}

        {activeTab === "notifications" && (
          <Suspense fallback={<LoadingSkeleton />}>
            <NotificationsView />
          </Suspense>
        )}

        {activeTab === "bank-transfers" && (
          <Suspense fallback={<LoadingSkeleton />}>
            <BankTransfersView />
          </Suspense>
        )}
      </main>

      <BrandedFooter />

      <BottomNav
        activeTab={activeTab}
        onTabChange={(tab) => navigateToTab(tab as SalesRepTab)}
        variant="sales-rep"
        unreadNotifications={unreadCount}
        unreadMessages={unreadMessages}
      />
    </div>
  )
}
