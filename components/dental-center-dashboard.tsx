"use client"

import { useEffect, useRef, useState } from "react"
import { useTheme } from "next-themes"
import { ArrowLeft, ArrowRight, LogOut, Moon, Package, Plus, Sun } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import type { Order } from "@/lib/database"
import { parseCenterProfile } from "@/lib/dental-center"
import { useLanguage } from "@/lib/language-context"
import { LanguageSwitcher } from "@/components/ui/language-switcher"
import { ForamenLogo } from "@/components/brand/foramen-logo"
import { Button, buttonVariants } from "@/components/ui/button"
import { CenterOrdersView } from "@/components/dental-center/center-orders-view"
import { CreateOrderView } from "@/components/sales-rep/create-order-view"
import { useTabHistory } from "@/lib/history-navigation"
import { cn } from "@/lib/utils"

type CenterTab = "orders" | "create-order"

const CENTER_TABS: CenterTab[] = ["orders", "create-order"]

function BrandedFooter() {
  return (
    <footer className="border-t border-border bg-card/50 py-4 text-center text-xs text-muted-foreground">
      <p className="font-medium">Developed & Powered by: Salim Alghoul © 2026</p>
    </footer>
  )
}

export function DentalCenterDashboard() {
  const { user, logout, checkUserStatus } = useAuth()
  const { t, language } = useLanguage()
  const { theme, setTheme } = useTheme()
  const [activeTab, setActiveTabState] = useState<CenterTab>("orders")
  const [editingOrder, setEditingOrder] = useState<Order | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const previousTabRef = useRef<CenterTab>(activeTab)

  const centerName = user?.full_name || user?.username || ""
  const profile = parseCenterProfile(user?.email)

  const { navigateToTab, exitTo } = useTabHistory<CenterTab>({
    variant: "dental-center",
    scope: user?.id ?? null,
    tabs: CENTER_TABS,
    rootTab: "orders",
    activeTab,
    setActiveTab: setActiveTabState,
    exitHint: t("nav.exitHint"),
    exitGuard: false,
  })

  useEffect(() => {
    const interval = setInterval(() => {
      checkUserStatus()
    }, 60000)
    return () => clearInterval(interval)
  }, [checkUserStatus])

  useEffect(() => {
    if (previousTabRef.current !== "orders" && activeTab === "orders") {
      setEditingOrder(null)
      setRefreshKey((key) => key + 1)
    }
    previousTabRef.current = activeTab
  }, [activeTab])

  const tabs: { id: CenterTab; label: string; icon: typeof Package }[] = [
    { id: "orders", label: t("center.myOrders"), icon: Package },
    { id: "create-order", label: t("center.newOrder"), icon: Plus },
  ]

  const openNewOrder = () => {
    setEditingOrder(null)
    navigateToTab("create-order")
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-50 border-b border-border bg-card/95 shadow-sm backdrop-blur-md supports-[backdrop-filter]:bg-card/80">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <ForamenLogo className="h-9 w-auto shrink-0 sm:h-10" priority />
            <span className="hidden h-9 w-px shrink-0 bg-border sm:block" aria-hidden="true" />
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold tracking-tight text-primary md:text-lg">
                {centerName}
              </h1>
              <p className="truncate text-xs text-muted-foreground">
                {t("center.dashboard")}
                {profile.doctorName ? ` • ${profile.doctorName}` : ""}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <LanguageSwitcher />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="rounded-full hover:bg-accent/10"
              aria-label={t("admin.toggleTheme")}
            >
              <Sun
                className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <Moon
                className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={logout}
              className="rounded-full hover:bg-destructive/10 hover:text-destructive"
              aria-label={language === "ar" ? "تسجيل الخروج" : "Log out"}
            >
              <LogOut className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
            </Button>
          </div>
        </div>

        <nav className="border-t border-border bg-card/50" aria-label={t("center.dashboard")}>
          <div className="mx-auto flex max-w-5xl items-center gap-1 px-2 md:px-4">
            {tabs.map(({ id, label, icon: Icon }) => {
              const isActive = activeTab === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    if (id === "create-order") {
                      openNewOrder()
                    } else if (activeTab === "orders") {
                      setEditingOrder(null)
                      setRefreshKey((key) => key + 1)
                    } else {
                      navigateToTab("orders")
                    }
                  }}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex flex-1 items-center justify-center gap-2 border-b-2 px-4 py-3 text-sm font-bold transition-colors",
                    isActive
                      ? "border-accent bg-accent/10 text-accent-strong"
                      : "border-transparent text-muted-foreground hover:bg-secondary/30 hover:text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" strokeWidth={isActive ? 2.5 : 1.75} aria-hidden="true" />
                  {label}
                </button>
              )
            })}
          </div>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 md:px-6 md:py-8">
        <div className="mb-4">
          <button
            type="button"
            onClick={() => exitTo("/centers")}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "gap-2 rounded-full px-4 text-sm font-bold shadow-sm",
            )}
          >
            {language === "ar" ? (
              <ArrowRight className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            ) : (
              <ArrowLeft className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            )}
            {t("center.backToHome")}
          </button>
        </div>
        {activeTab === "orders" ? (
          <CenterOrdersView
            refreshKey={refreshKey}
            onEditOrder={(order) => {
              setEditingOrder(order)
              navigateToTab("create-order")
            }}
            onCreateOrder={openNewOrder}
          />
        ) : (
          <CreateOrderView
            key={editingOrder?.id ?? "new"}
            variant="dental_center"
            editingOrder={editingOrder}
            onSubmitted={() => setRefreshKey((key) => key + 1)}
            onDone={() => {
              setEditingOrder(null)
              navigateToTab("orders", { replace: true })
            }}
          />
        )}
      </main>

      <BrandedFooter />
    </div>
  )
}
