"use client"

import { useEffect, useRef, useState } from "react"
import useSWR from "swr"
import { Building2, Facebook, Phone, Stethoscope, X } from "lucide-react"
import {
  createDefaultDraftPageContent,
  DRAFT_HIGHLIGHTS_SWR_KEY,
  fetchDraftPageContent,
  hasCompanyInfo,
  hasDoctorInfo,
  type DraftPageInfo,
} from "@/lib/draft-highlights"
import { useHistoryOverlay } from "@/lib/history-navigation"
import { useLanguage } from "@/lib/language-context"
import { cn } from "@/lib/utils"

type DraftInfoPanel = "doctors" | "company"

function DraftInfoViewer({
  panel,
  info,
  onClose,
}: {
  panel: DraftInfoPanel | null
  info: DraftPageInfo
  onClose: () => void
}) {
  const { t, language } = useLanguage()
  const closeRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const open = panel !== null

  useHistoryOverlay(open, () => onCloseRef.current(), "draft-info-viewer")

  useEffect(() => {
    if (!open) return
    const previousFocus = document.activeElement as HTMLElement | null
    // Capture phase so Escape closes only this sheet and never the draft picker behind it.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.preventDefault()
      event.stopPropagation()
      onCloseRef.current()
    }
    window.addEventListener("keydown", handleKeyDown, true)
    closeRef.current?.focus({ preventScroll: true })
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true)
      previousFocus?.focus?.({ preventScroll: true })
    }
  }, [open])

  if (!panel) return null
  if (panel === "doctors" && info.doctors.length === 0) return null
  if (panel === "company" && !hasCompanyInfo(info)) return null

  const isDoctors = panel === "doctors"
  const title = t(isDoctors ? "draftInfo.doctorsTitle" : "draftInfo.companyTitle")
  const PanelIcon = isDoctors ? Stethoscope : Building2

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="draft-info-viewer-title"
      className="fixed inset-0 z-[96] flex items-end justify-center bg-brand-navy-deep/60 backdrop-blur-sm sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCloseRef.current()
      }}
    >
      <div
        dir={language === "ar" ? "rtl" : "ltr"}
        className="draft-info-sheet-enter flex max-h-[86dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[1.75rem] border border-border bg-card text-card-foreground shadow-2xl sm:rounded-[1.75rem]"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border/70 px-4 py-3 sm:px-5">
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary">
              <PanelIcon className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            </span>
            <span id="draft-info-viewer-title" className="truncate text-sm font-extrabold text-primary">
              {title}
            </span>
          </span>
          <button
            ref={closeRef}
            type="button"
            onClick={() => onCloseRef.current()}
            aria-label={t("draftInfo.close")}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-95"
          >
            <X className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto overscroll-contain px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3 sm:px-5 sm:pb-4">
          {isDoctors ? (
            <ul className="space-y-2.5">
              {info.doctors.map((doctor) => (
                <li key={doctor.id} className="rounded-2xl border border-border bg-background/60 p-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border bg-brand-white text-primary/60">
                      {doctor.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={doctor.imageUrl}
                          alt={doctor.name || t("draftInfo.doctorPhotoAlt")}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Stethoscope className="h-8 w-8" strokeWidth={1.75} aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      {doctor.name && (
                        <p className="text-pretty text-sm font-extrabold leading-snug" dir="auto">
                          {doctor.name}
                        </p>
                      )}
                      {doctor.specialty && (
                        <span
                          className="inline-block rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-bold leading-relaxed text-secondary-foreground"
                          dir="auto"
                        >
                          {doctor.specialty}
                        </span>
                      )}
                      {doctor.phone && (
                        <div>
                          <a
                            href={`tel:${doctor.phone.replace(/[^\d+]/g, "")}`}
                            aria-label={`${t("draftInfo.phoneLabel")}: ${doctor.phone}`}
                            className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-card px-3 py-1 text-xs font-extrabold text-primary transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                            dir="ltr"
                          >
                            <Phone className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                            <span className="numeric">{doctor.phone}</span>
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                  {doctor.bio && (
                    <p
                      className="mt-2.5 whitespace-pre-wrap border-t border-border/70 pt-2.5 text-pretty text-xs font-medium leading-relaxed text-muted-foreground"
                      dir="auto"
                    >
                      {doctor.bio}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="space-y-3">
              {info.company.imageUrl && (
                <div className="flex justify-center overflow-hidden rounded-2xl border border-border bg-brand-white p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={info.company.imageUrl}
                    alt={info.company.name || t("draftInfo.admin.companyImage")}
                    loading="lazy"
                    className="block h-auto max-h-52 w-auto max-w-full object-contain"
                  />
                </div>
              )}
              {info.company.name && (
                <h3 className="text-pretty text-base font-extrabold leading-snug text-primary" dir="auto">
                  {info.company.name}
                </h3>
              )}
              {info.company.description && (
                <p
                  className="whitespace-pre-wrap text-pretty text-sm font-medium leading-relaxed text-muted-foreground"
                  dir="auto"
                >
                  {info.company.description}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function DraftInfoLinks({ className }: { className?: string }) {
  const { t } = useLanguage()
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
  const [openPanel, setOpenPanel] = useState<DraftInfoPanel | null>(null)
  const info = content.info
  const showDoctors = hasDoctorInfo(info)
  const showCompany = hasCompanyInfo(info)
  const facebookUrl = info.facebookUrl

  if (!showDoctors && !showCompany && !facebookUrl) return null

  const iconButtonClass =
    "flex h-14 w-14 items-center justify-center rounded-full border-2 border-border bg-card shadow-md transition group-hover:border-primary/50 group-hover:bg-secondary group-active:scale-95"
  const linkItemClass =
    "group flex w-[78px] flex-col items-center gap-1.5 rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
  const iconClass = "h-7 w-7"
  const labelClass = "text-center text-[11px] font-extrabold leading-tight text-primary"

  return (
    <section
      className={cn("flex items-start justify-end gap-1 sm:gap-3", className)}
      aria-label={t("draftInfo.quickLinks")}
    >
      {showDoctors && (
        <button
          type="button"
          onClick={() => setOpenPanel("doctors")}
          title={t("draftInfo.doctorsLabel")}
          className={linkItemClass}
        >
          <span className={cn(iconButtonClass, "text-primary")}>
            <Stethoscope className={iconClass} strokeWidth={2.25} aria-hidden="true" />
          </span>
          <span className={labelClass}>{t("draftInfo.teamShort")}</span>
        </button>
      )}
      {showCompany && (
        <button
          type="button"
          onClick={() => setOpenPanel("company")}
          title={t("draftInfo.companyLabel")}
          className={linkItemClass}
        >
          <span className={cn(iconButtonClass, "text-primary")}>
            <Building2 className={iconClass} strokeWidth={2.25} aria-hidden="true" />
          </span>
          <span className={labelClass}>{t("draftInfo.aboutShort")}</span>
        </button>
      )}
      {facebookUrl && (
        <a
          href={facebookUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("draftInfo.facebookLabel")}
          title={t("draftInfo.facebookLabel")}
          className={cn(linkItemClass, "w-14")}
        >
          <span className={cn(iconButtonClass, "text-brand-facebook")}>
            <Facebook className={iconClass} strokeWidth={2.25} aria-hidden="true" />
          </span>
        </a>
      )}

      <DraftInfoViewer panel={openPanel} info={info} onClose={() => setOpenPanel(null)} />
    </section>
  )
}
