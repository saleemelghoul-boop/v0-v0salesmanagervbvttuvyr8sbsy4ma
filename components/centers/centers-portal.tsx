"use client"

import { useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { useTheme } from "next-themes"
import { FileDown, LogIn, LogOut, Moon, PackageCheck, Sun } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import {
  createDefaultDraftPageContent,
  DRAFT_HIGHLIGHTS_SWR_KEY,
  fetchDraftPageContent,
  getActiveDraftHighlights,
  getActivePortalNotices,
} from "@/lib/draft-highlights"
import { isDentalCenterAccount } from "@/lib/dental-center"
import { rememberPortalOrigin } from "@/lib/history-navigation"
import { useLanguage } from "@/lib/language-context"
import { cn } from "@/lib/utils"
import { ForamenLogo } from "@/components/brand/foramen-logo"
import { TopDateTimeBar } from "@/components/top-date-time-bar"
import { Button } from "@/components/ui/button"
import { LanguageSwitcher } from "@/components/ui/language-switcher"
import { DraftInfoLinks } from "@/components/sales-rep/draft-info-links"
import {
  DraftReferencePicker,
  type DraftReferenceItem,
} from "@/components/sales-rep/draft-reference-picker"
import { PortalWatermark } from "@/components/centers/portal-watermark"
import { PortalProductsCard } from "@/components/centers/portal-products-card"
import { PortalHighlightZone } from "@/components/centers/portal-highlight-zone"
import { PortalNoticesZone } from "@/components/centers/portal-notices-zone"
import { PortalFutureZone } from "@/components/centers/portal-future-zone"
import { CenterNotificationsButton } from "@/components/centers/center-notifications-button"

const NO_DRAFT_ITEMS: DraftReferenceItem[] = []

const focusRing =
  "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-cyan/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background"

export function CentersPortal() {
  const { t } = useLanguage()
  const { user, logout } = useAuth()
  const { theme, setTheme } = useTheme()
  const { data: content = createDefaultDraftPageContent() } = useSWR(
    DRAFT_HIGHLIGHTS_SWR_KEY,
    fetchDraftPageContent,
    {
      fallbackData: createDefaultDraftPageContent(),
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
      refreshInterval: 30000,
      keepPreviousData: true,
    },
  )
  const [draftOpen, setDraftOpen] = useState(false)

  const activeCards = getActiveDraftHighlights(content.cards)
  const hasOffers = activeCards.some((card) => card.kind === "offer")
  const hasNotices = getActivePortalNotices(content.notices).length > 0
  const hasCenterSession = isDentalCenterAccount(user)

  return (
    <div className="draft-picker-surface relative min-h-screen overflow-x-clip bg-background text-foreground">
      <TopDateTimeBar />
      <PortalWatermark />

      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/75">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
          <Link
            href="/centers"
            aria-label={t("portal.title")}
            className={cn("flex min-w-0 items-center gap-3 rounded-2xl", focusRing)}
          >
            <ForamenLogo className="h-8 w-auto shrink-0 sm:h-9" priority />
            <span className="hidden h-8 w-px shrink-0 bg-border sm:block" aria-hidden="true" />
            <span className="hidden min-w-0 sm:block">
              <span className="block truncate text-sm font-extrabold leading-tight text-primary">
                {t("portal.title")}
              </span>
              <span className="block truncate text-[11px] font-semibold text-muted-foreground">
                {t("portal.subtitle")}
              </span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <LanguageSwitcher />
            {hasCenterSession && <CenterNotificationsButton />}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="hidden rounded-full hover:bg-accent/10 sm:inline-flex"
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
            {hasCenterSession && (
              <button
                type="button"
                onClick={logout}
                className={cn(
                  "inline-flex h-10 items-center justify-center gap-1.5 rounded-2xl border border-destructive/35 bg-destructive/5 px-3 text-xs font-extrabold text-destructive transition hover:bg-destructive/10 active:scale-[0.98] sm:px-4 sm:text-sm",
                  focusRing,
                )}
              >
                <LogOut className="h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                <span className="truncate">{t("portal.logout")}</span>
              </button>
            )}
            <Link
              href="/"
              replace={!hasCenterSession}
              onClick={() => {
                if (hasCenterSession) rememberPortalOrigin()
              }}
              className={cn(
                "inline-flex h-10 items-center justify-center gap-1.5 rounded-2xl bg-brand-navy px-3 text-xs font-extrabold text-white shadow-sm shadow-brand-navy/25 transition hover:bg-brand-navy-deep active:scale-[0.98] sm:px-4 sm:text-sm",
                focusRing,
              )}
            >
              <LogIn className="h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />
              <span className="truncate">
                {hasCenterSession ? t("portal.ordersCta") : t("portal.loginCta")}
              </span>
            </Link>
          </div>
        </div>
      </header>

      <main className="relative mx-auto w-full max-w-7xl px-4 pb-14 pt-5 sm:px-6 sm:pt-8 lg:px-8">
        <section
          aria-labelledby="portal-hero-title"
          className="water-tile portal-hero-surface rounded-[2rem] border border-border p-6 sm:p-10 lg:p-12"
        >
          <div className="relative z-10">
            <div className="max-w-2xl space-y-4">
              <p className="flex items-center gap-2.5 text-[11px] font-extrabold tracking-[0.16em] text-accent-strong">
                <span className="h-1.5 w-7 rounded-full bg-accent" aria-hidden="true" />
                {t("portal.heroEyebrow")}
              </p>
              <h1
                id="portal-hero-title"
                className="text-balance text-3xl font-extrabold leading-[1.15] text-primary sm:text-5xl"
              >
                {t("portal.heroTitle")}
              </h1>
              <p className="text-pretty text-sm font-medium leading-relaxed text-muted-foreground sm:text-base">
                {t("portal.heroDescription")}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {content.portal.showProductsCard && (
                  <PortalProductsCard onOpen={() => setDraftOpen(true)} />
                )}
                <a
                  href="/api/draft-pdf"
                  download="Foramen-Draft-A3.pdf"
                  aria-label={t("portal.downloadPdfAriaLabel")}
                  className={cn(
                    "group inline-flex h-14 items-center justify-center gap-3 rounded-2xl border border-brand-navy/20 bg-card px-4 text-sm font-extrabold text-primary shadow-sm transition hover:border-brand-sky/70 hover:bg-secondary/70 active:scale-[0.98] sm:px-5",
                    focusRing,
                  )}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary ring-1 ring-brand-sky/35 transition-colors group-hover:bg-card">
                    <FileDown className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
                  </span>
                  <span className="flex flex-col items-start leading-tight">
                    <span>{t("portal.downloadPdf")}</span>
                    <span className="text-[10px] font-bold tracking-wide text-muted-foreground">
                      {t("portal.pdfBadge")}
                    </span>
                  </span>
                </a>
              </div>
            </div>
          </div>
        </section>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-3 rounded-2xl border border-border bg-card px-4 py-3 sm:mt-5 sm:px-5">
          <p className="flex items-center gap-2 text-xs font-bold leading-relaxed text-muted-foreground">
            <PackageCheck
              className="h-4 w-4 shrink-0 text-accent-strong"
              strokeWidth={2.25}
              aria-hidden="true"
            />
            <span className="max-w-md text-pretty">{t("portal.heroNote")}</span>
          </p>
          <DraftInfoLinks className="ms-auto" />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:mt-6 sm:gap-5 lg:grid-cols-12">
          <PortalHighlightZone
            cards={content.cards}
            kind="new_arrival"
            hintKey="portal.newArrivalsHint"
            emptyKey="portal.empty.newArrivals"
            className="lg:col-span-7"
          />
          <PortalHighlightZone
            cards={content.cards}
            kind="coming_soon"
            hintKey="portal.comingSoonHint"
            emptyKey="portal.empty.comingSoon"
            className="lg:col-span-5"
          />
          {hasOffers && (
            <PortalHighlightZone
              cards={content.cards}
              kind="offer"
              hintKey="portal.offersHint"
              emptyKey="portal.empty.offers"
              className="lg:col-span-12"
              gridClassName="grid-cols-2 md:grid-cols-3"
            />
          )}
          {hasNotices && <PortalNoticesZone notices={content.notices} className="lg:col-span-12" />}
          {content.portal.showFutureZone && <PortalFutureZone className="lg:col-span-12" />}
        </div>
      </main>

      <footer className="border-t border-border/70 bg-card/50 py-4 text-center text-xs text-muted-foreground">
        <p className="font-medium">{t("portal.footer")}</p>
      </footer>

      <DraftReferencePicker
        open={draftOpen}
        onOpenChange={setDraftOpen}
        selected={NO_DRAFT_ITEMS}
        onChange={() => {}}
        browseOnly
        title={t("portal.draftPickerTitle")}
        description={t("portal.draftPickerDescription")}
      />
    </div>
  )
}
