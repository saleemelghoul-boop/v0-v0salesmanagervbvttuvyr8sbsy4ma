"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { LanguageSwitcher } from "@/components/ui/language-switcher"
import {
  LogOut,
  Users,
  Package,
  Star,
  Bell,
  Shield,
  BarChart,
  Moon,
  Sun,
  MessageSquare,
  TrendingDown,
  Wallet,
  Settings,
  ChevronDown,
} from "lucide-react"
import { ManageRepsView } from "@/components/admin/manage-reps-view"
import { ManageProductsView } from "@/components/admin/manage-products-view"
import { ManageFeaturedProductView } from "@/components/admin/manage-featured-product-view"
import { OrdersManagementView } from "@/components/admin/orders-management-view"
import { ManageAdminsView } from "@/components/admin/manage-admins-view"
import { SalesRepsStats } from "@/components/admin/sales-reps-stats"
import { BroadcastMessage } from "@/components/admin/broadcast-message"
import { ManageTargetDeductionsView } from "@/components/admin/manage-target-deductions-view"
import { ManageAdvancesView } from "@/components/admin/manage-advances-view"
import { DownloadReportButton } from "@/components/admin/download-report-button"
import { useTheme } from "next-themes"
import { BottomNav } from "@/components/bottom-nav"
import Image from "next/image"
import { useLanguage } from "@/lib/language-context"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"

type AdminTab =
  | "reps"
  | "products"
  | "featured"
  | "orders"
  | "admins"
  | "stats"
  | "broadcast"
  | "targets"
  | "advances"
  | "management"

function BrandedFooter() {
  return (
    <footer className="hidden md:block py-4 text-center text-xs text-muted-foreground border-t border-border bg-card/50">
      <p className="font-medium">Developed & Powered by: Salim Alghoul © 2026</p>
    </footer>
  )
}

export function AdminDashboard() {
  const { user, logout, checkUserStatus } = useAuth()
  const [activeTab, setActiveTab] = useState<AdminTab>("orders")
  const { theme, setTheme } = useTheme()
  const { t, language } = useLanguage()

  const hasFullPermission = user?.role === "admin" && (user?.admin_permission === "full" || !user?.admin_permission)

  const isManagementTab = ["stats", "reps", "products", "admins"].includes(activeTab)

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
      <header className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur-md supports-[backdrop-filter]:bg-card/80 shadow-lg">
        <div className="flex h-16 items-center justify-between px-4 md:px-6 max-w-7xl mx-auto">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-lg overflow-hidden">
              <Image src="/logo.png" alt="Teriaq Jadid" width={48} height={48} className="object-contain" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground tracking-tight">
                {t("admin.welcome")} {user?.full_name || user?.username}
              </h1>
              <p className="text-xs text-muted-foreground">{t("admin.dashboard")}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {hasFullPermission && <DownloadReportButton />}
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

      {/* Desktop Navigation */}
      <div className="border-b border-border bg-card/50 hidden md:block">
        <div className="flex h-16 items-center justify-between px-4 md:px-6 max-w-7xl mx-auto">
          <button
            onClick={() => setActiveTab("orders")}
            className={`flex flex-1 items-center justify-center gap-2 border-b-2 px-6 py-4 text-sm font-semibold transition-all ${
              activeTab === "orders"
                ? "border-primary text-primary bg-primary/5"
                : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/30"
            }`}
          >
            <Bell className="h-5 w-5" strokeWidth={1.5} />
            <span className="hidden sm:inline">{t("admin.orders")}</span>
          </button>
          {hasFullPermission && (
            <>
              <button
                onClick={() => setActiveTab("broadcast")}
                className={`flex flex-1 items-center justify-center gap-2 border-b-2 px-6 py-4 text-sm font-semibold transition-all ${
                  activeTab === "broadcast"
                    ? "border-primary text-primary bg-primary/5"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/30"
                }`}
              >
                <MessageSquare className="h-5 w-5" strokeWidth={1.5} />
                <span className="hidden sm:inline">{t("admin.messages")}</span>
              </button>
              <button
                onClick={() => setActiveTab("targets")}
                className={`flex flex-1 items-center justify-center gap-2 border-b-2 px-6 py-4 text-sm font-semibold transition-all ${
                  activeTab === "targets"
                    ? "border-primary text-primary bg-primary/5"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/30"
                }`}
              >
                <TrendingDown className="h-5 w-5" strokeWidth={1.5} />
                <span className="hidden sm:inline">{t("admin.targets")}</span>
              </button>
              <button
                onClick={() => setActiveTab("advances")}
                className={`flex flex-1 items-center justify-center gap-2 border-b-2 px-6 py-4 text-sm font-semibold transition-all ${
                  activeTab === "advances"
                    ? "border-primary text-primary bg-primary/5"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/30"
                }`}
              >
                <Wallet className="h-5 w-5" strokeWidth={1.5} />
                <span className="hidden sm:inline">{t("admin.advances")}</span>
              </button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    className={`flex flex-1 items-center justify-center gap-2 border-b-2 px-6 py-4 text-sm font-semibold transition-all ${
                      isManagementTab
                        ? "border-primary text-primary bg-primary/5"
                        : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/30"
                    }`}
                  >
                    <Settings className="h-5 w-5" strokeWidth={1.5} />
                    <span className="hidden sm:inline">{language === "ar" ? "مركز الإدارة" : "Management Hub"}</span>
                    <ChevronDown className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center" className="w-48">
                  <DropdownMenuItem
                    onClick={() => setActiveTab("stats")}
                    className={activeTab === "stats" ? "bg-primary/10 text-primary" : ""}
                  >
                    <BarChart className="h-4 w-4 mr-2" strokeWidth={1.5} />
                    {t("admin.stats")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setActiveTab("reps")}
                    className={activeTab === "reps" ? "bg-primary/10 text-primary" : ""}
                  >
                    <Users className="h-4 w-4 mr-2" strokeWidth={1.5} />
                    {t("admin.reps")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setActiveTab("products")}
                    className={activeTab === "products" ? "bg-primary/10 text-primary" : ""}
                  >
                    <Package className="h-4 w-4 mr-2" strokeWidth={1.5} />
                    {t("admin.products")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setActiveTab("admins")}
                    className={activeTab === "admins" ? "bg-primary/10 text-primary" : ""}
                  >
                    <Shield className="h-4 w-4 mr-2" strokeWidth={1.5} />
                    {t("admin.admins")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setActiveTab("featured")}
                    className={activeTab === "featured" ? "bg-primary/10 text-primary" : ""}
                  >
                    <Star className="h-4 w-4 mr-2" strokeWidth={1.5} />
                    المنتج المميز
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}
        </div>
      </div>

      {/* Mobile Navigation */}
      <div className="md:hidden border-b border-border bg-card/50">
        <div className="flex items-center justify-between px-2 py-2 overflow-x-auto">
          <button
            onClick={() => setActiveTab("orders")}
            className={`flex-shrink-0 flex items-center justify-center gap-1 border-b-2 px-3 py-2 text-xs font-semibold transition-all ${
              activeTab === "orders"
                ? "border-primary text-primary bg-primary/5"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Bell className="h-4 w-4" strokeWidth={1.5} />
            <span>{t("admin.orders")}</span>
          </button>
          {hasFullPermission && (
            <>
              <button
                onClick={() => setActiveTab("broadcast")}
                className={`flex-shrink-0 flex items-center justify-center gap-1 border-b-2 px-3 py-2 text-xs font-semibold transition-all ${
                  activeTab === "broadcast"
                    ? "border-primary text-primary bg-primary/5"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <MessageSquare className="h-4 w-4" strokeWidth={1.5} />
                <span>{t("admin.messages")}</span>
              </button>
              <button
                onClick={() => setActiveTab("targets")}
                className={`flex-shrink-0 flex items-center justify-center gap-1 border-b-2 px-3 py-2 text-xs font-semibold transition-all ${
                  activeTab === "targets"
                    ? "border-primary text-primary bg-primary/5"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <TrendingDown className="h-4 w-4" strokeWidth={1.5} />
                <span>{t("admin.targets")}</span>
              </button>
              <button
                onClick={() => setActiveTab("advances")}
                className={`flex-shrink-0 flex items-center justify-center gap-1 border-b-2 px-3 py-2 text-xs font-semibold transition-all ${
                  activeTab === "advances"
                    ? "border-primary text-primary bg-primary/5"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <Wallet className="h-4 w-4" strokeWidth={1.5} />
                <span>{t("admin.advances")}</span>
              </button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    className={`flex-shrink-0 flex items-center justify-center gap-1 border-b-2 px-3 py-2 text-xs font-semibold transition-all ${
                      isManagementTab
                        ? "border-primary text-primary bg-primary/5"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Settings className="h-4 w-4" strokeWidth={1.5} />
                    <ChevronDown className="h-3 w-3" strokeWidth={1.5} />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center" className="w-48">
                  <DropdownMenuItem
                    onClick={() => setActiveTab("stats")}
                    className={activeTab === "stats" ? "bg-primary/10 text-primary" : ""}
                  >
                    <BarChart className="h-4 w-4 mr-2" strokeWidth={1.5} />
                    {t("admin.stats")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setActiveTab("reps")}
                    className={activeTab === "reps" ? "bg-primary/10 text-primary" : ""}
                  >
                    <Users className="h-4 w-4 mr-2" strokeWidth={1.5} />
                    {t("admin.reps")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setActiveTab("products")}
                    className={activeTab === "products" ? "bg-primary/10 text-primary" : ""}
                  >
                    <Package className="h-4 w-4 mr-2" strokeWidth={1.5} />
                    {t("admin.products")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setActiveTab("admins")}
                    className={activeTab === "admins" ? "bg-primary/10 text-primary" : ""}
                  >
                    <Shield className="h-4 w-4 mr-2" strokeWidth={1.5} />
                    {t("admin.admins")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setActiveTab("featured")}
                    className={activeTab === "featured" ? "bg-primary/10 text-primary" : ""}
                  >
                    <Star className="h-4 w-4 mr-2" strokeWidth={1.5} />
                    المنتج المميز
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}
        </div>
      </div>
      </div>

      <main className="px-4 py-6 md:px-6 md:py-8 max-w-7xl mx-auto">
        {activeTab === "orders" && <OrdersManagementView />}
        {activeTab === "broadcast" && hasFullPermission && <BroadcastMessage />}
        {activeTab === "targets" && hasFullPermission && <ManageTargetDeductionsView />}
        {activeTab === "advances" && hasFullPermission && <ManageAdvancesView />}
        {activeTab === "stats" && hasFullPermission && <SalesRepsStats />}
        {activeTab === "reps" && hasFullPermission && <ManageRepsView />}
        {activeTab === "products" && hasFullPermission && <ManageProductsView />}
        {activeTab === "featured" && hasFullPermission && <ManageFeaturedProductView />}
        {activeTab === "admins" && hasFullPermission && <ManageAdminsView />}
      </main>

      <BrandedFooter />

      <BottomNav
        activeTab={activeTab}
        onTabChange={(tab) => setActiveTab(tab as AdminTab)}
        variant="admin"
        hasFullPermission={hasFullPermission}
      />
    </div>
  )
}
