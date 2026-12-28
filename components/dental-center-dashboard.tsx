"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { useTheme } from "next-themes"
import { LogOut, Moon, Package, Plus, Sun } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import type { Order } from "@/lib/database"
import { parseCenterProfile } from "@/lib/dental-center"
import { useLanguage } from "@/lib/language-context"
import { LanguageSwitcher } from "@/components/ui/language-switcher"
import { Button } from "@/components/ui/button"
import { CenterOrdersView } from "@/components/dental-center/center-orders-view"
import { CreateOrderView } from "@/components/sales-rep/create-order-view"
import { cn } from "@/lib/utils"

type CenterTab = "orders" | "create-order"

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
  const [activeTab, setActiveTab] = useState<CenterTab>("orders")
  const [editingOrder, setEditingOrder] = useState<Order | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  const centerName = user?.full_name || user?.username || ""
  const profile = parseCenterProfile(user?.email)

  useEffect(() => {
    const interval = setInterval(() => {
      checkUserStatus()
    }, 60000)
    return () => clearInterval(interval)
  }, [checkUserStatus])

  const tabs: { id: CenterTab; label: string; icon: typeof Package }[] = [
    { id: "orders", label: t("center.myOrders"), icon: Package },
    { id: "create-order", label: t("center.newOrder"), icon: Plus },
  ]

  const openNewOrder = () => {
    setEditingOrder(null)
    setActiveTab("create-order")
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-50 border-b border-border bg-card/95 shadow-sm backdrop-blur-md supports-[backdrop-filter]:bg-card/80">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary text-primary-foreground shadow-md">
              <Image src="/logo.png" alt="Teriaq Jadid" width={44} height={44} className="object-contain" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-base font-extrabold tracking-tight text-foreground md:text-lg">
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
                    if (id === "create-order") openNewOrder()
                    else {
                      setEditingOrder(null)
                      setRefreshKey((key) => key + 1)
                      setActiveTab("orders")
                    }
                  }}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex flex-1 items-center justify-center gap-2 border-b-2 px-4 py-3 text-sm font-bold transition-colors",
                    isActive
                      ? "border-primary bg-primary/5 text-primary"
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
        {activeTab === "orders" ? (
          <CenterOrdersView
            refreshKey={refreshKey}
            onEditOrder={(order) => {
              setEditingOrder(order)
              setActiveTab("create-order")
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
              setActiveTab("orders")
              setRefreshKey((key) => key + 1)
            }}
          />
        )}
      </main>

      <BrandedFooter />
    </div>
  )
}
