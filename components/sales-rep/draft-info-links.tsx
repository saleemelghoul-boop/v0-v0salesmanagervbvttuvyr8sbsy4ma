"use client"

import { useEffect, useRef, useState } from "react"
import useSWR from "swr"
import { Building2, Facebook, Maximize2, Phone, Stethoscope, X } from "lucide-react"
import {
  createDefaultDraftPageContent,
  DRAFT_HIGHLIGHTS_SWR_KEY,
  fetchDraftPageContent,
  hasCompanyInfo,
  hasDoctorInfo,
  type DraftDoctor,
  type DraftPageInfo,
} from "@/lib/draft-highlights"
import { useHistoryOverlay } from "@/lib/history-navigation"
import { useLanguage } from "@/lib/language-context"
import { ImageLightbox } from "@/components/ui/image-lightbox"
import { cn } from "@/lib/utils"

type DraftInfoPanel = "doctors" | "company"

function DraftDoctorViewer({
  doctor,
  onClose,
}: {
  doctor: DraftDoctor | null
  onClose: () => void
}) {
  const { t, language } = useLanguage()
  const closeRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const lightboxOpenRef = useRef(false)
  lightboxOpenRef.current = lightboxOpen
  const open = doctor !== null

  useHistoryOverlay(open, () => onCloseRef.current(), "draft-doctor-viewer")
  useHistoryOverlay(open && lightboxOpen, () => setLightboxOpen(false), "draft-doctor-lightbox")

  useEffect(() => {
    if (!open) setLightboxOpen(false)
  }, [open])

  useEffect(() => {
    if (!open) return
    const previousFocus = document.activeElement as HTMLElement | null
    // Capture phase so Escape closes only this viewer and never the panel behind it.
    // While the image lightbox is above this viewer, let the lightbox handle Escape instead.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || lightboxOpenRef.current) return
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

  if (!doctor) return null

  const showImage = Boolean(doctor.imageUrl) && failedUrl !== doctor.imageUrl
  const photoAlt = doctor.name || t("draftInfo.doctorPhotoAlt")

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="draft-doctor-viewer-title"
      dir={language === "ar" ? "rtl" : "ltr"}
      className="draft-highlight-backdrop draft-highlight-viewer-enter fixed inset-0 z-[97] flex flex-col overflow-hidden text-brand-white outline-none"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.85rem)] sm:px-6">
        <span className="inline-flex min-w-0 items-center gap-2 rounded-full border border-brand-white/25 bg-brand-white/10 px-3.5 py-2 text-xs font-extrabold text-brand-white backdrop-blur-md sm:text-sm">
          <Stethoscope className="h-5 w-5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
          <span id="draft-doctor-viewer-title" className="truncate" dir="auto">
            {doctor.name || t("draftInfo.doctorsTitle")}
          </span>
        </span>
        <button
          ref={closeRef}
          type="button"
          onClick={() => onCloseRef.current()}
          aria-label={t("draftInfo.close")}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-brand-white/25 bg-brand-white/10 text-brand-white backdrop-blur-md transition hover:bg-brand-white/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-cyan/50 active:scale-95"
        >
          <X className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(env(safe-area-inset-bottom)+2rem)] sm:px-6">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 sm:gap-5">
          <div className="flex justify-center overflow-hidden rounded-[1.9rem] border border-brand-white/20 bg-brand-white/10 p-1.5 shadow-[0_28px_60px_-30px_rgba(0,0,0,0.7)] sm:p-2.5">
            {showImage ? (
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label={t("draftHighlights.openImage")}
                className="group/image relative block cursor-zoom-in overflow-hidden rounded-[1.5rem] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-cyan/50"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={doctor.imageUrl}
                  alt={photoAlt}
                  onError={() => setFailedUrl(doctor.imageUrl)}
                  className="block h-auto max-h-[52dvh] w-auto max-w-full rounded-[1.5rem] object-contain"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute end-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-brand-white/25 bg-brand-navy-deep/60 text-brand-white backdrop-blur-md transition group-hover/image:bg-brand-navy-deep/85"
                >
                  <Maximize2 className="h-4 w-4" strokeWidth={2.25} />
                </span>
              </button>
            ) : (
              <div className="flex w-full flex-col items-center justify-center gap-3 rounded-[1.5rem] bg-brand-navy-deep/30 px-6 py-14 text-center sm:py-16">
                <span className="flex h-20 w-20 items-center justify-center rounded-[1.75rem] bg-brand-white/15 text-brand-white ring-2 ring-brand-white/45">
                  <Stethoscope className="h-10 w-10 sm:h-11 sm:w-11" strokeWidth={2.1} aria-hidden="true" />
                </span>
                <p className="max-w-xs text-sm font-bold leading-relaxed text-brand-white/80">
                  {t("draftHighlights.noImage")}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-[1.6rem] border border-brand-white/20 bg-brand-white/10 p-4 backdrop-blur-md sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <div className="min-w-0 space-y-1.5">
                {doctor.name && (
                  <h3 className="text-pretty text-lg font-extrabold leading-snug text-brand-white" dir="auto">
                    {doctor.name}
                  </h3>
                )}
                {doctor.specialty && (
                  <span
                    className="inline-block rounded-full bg-brand-cyan/20 px-2.5 py-0.5 text-[11px] font-bold leading-relaxed text-brand-cyan"
                    dir="auto"
                  >
                    {doctor.specialty}
                  </span>
                )}
              </div>
              {showImage && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-white/75">
                  <Maximize2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                  {t("draftHighlights.imageHint")}
                </span>
              )}
            </div>

            {doctor.phone && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-extrabold tracking-wide text-brand-cyan">
                  {t("draftInfo.admin.doctorPhone")}
                </p>
                <a
                  href={`tel:${doctor.phone.replace(/[^\d+]/g, "")}`}
                  aria-label={`${t("draftInfo.phoneLabel")}: ${doctor.phone}`}
                  className="inline-flex items-center gap-2 rounded-full bg-brand-cyan px-4 py-2.5 text-sm font-extrabold text-brand-navy-deep transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-cyan/40 active:scale-95"
                  dir="ltr"
                >
                  <Phone className="h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                  <span className="numeric">{doctor.phone}</span>
                </a>
              </div>
            )}

            {doctor.bio && (
              <div className="space-y-1.5 border-t border-brand-white/15 pt-3">
                <p className="text-[11px] font-extrabold tracking-wide text-brand-cyan">
                  {t("draftInfo.admin.doctorBio")}
                </p>
                <p
                  className="whitespace-pre-wrap text-pretty text-[15px] font-medium leading-relaxed text-brand-white/95"
                  dir="auto"
                >
                  {doctor.bio}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <ImageLightbox
        isOpen={lightboxOpen && showImage}
        imageUrl={doctor.imageUrl}
        onClose={() => setLightboxOpen(false)}
        alt={photoAlt}
      />
    </div>
  )
}

function DraftInfoViewer({
  panel,
  info,
  onClose,
  onOpenDoctor,
  childOverlayOpenRef,
}: {
  panel: DraftInfoPanel | null
  info: DraftPageInfo
  onClose: () => void
  onOpenDoctor: (doctor: DraftDoctor) => void
  childOverlayOpenRef: { current: boolean }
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
    // While the doctor viewer or its image lightbox is above this sheet, let that handle Escape.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || childOverlayOpenRef.current) return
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
  }, [open, childOverlayOpenRef])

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
                    <button
                      type="button"
                      onClick={() => onOpenDoctor(doctor)}
                      aria-label={`${doctor.name || t("draftInfo.doctorPhotoAlt")} — ${t("draftHighlights.openImage")}`}
                      className="group/photo relative flex h-20 w-20 shrink-0 cursor-zoom-in items-center justify-center overflow-hidden rounded-2xl border border-border bg-brand-white text-primary/60 transition hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-95"
                    >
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
                      <span
                        aria-hidden="true"
                        className="absolute end-1 top-1 flex h-6 w-6 items-center justify-center rounded-full border border-brand-white/40 bg-brand-navy-deep/65 text-brand-white backdrop-blur-sm transition group-hover/photo:bg-brand-navy-deep/90"
                      >
                        <Maximize2 className="h-3 w-3" strokeWidth={2.5} />
                      </span>
                    </button>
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
  const [openDoctorId, setOpenDoctorId] = useState<string | null>(null)
  const info = content.info
  const showDoctors = hasDoctorInfo(info)
  const showCompany = hasCompanyInfo(info)
  const facebookUrl = info.facebookUrl
  const openDoctor = openDoctorId ? info.doctors.find((doctor) => doctor.id === openDoctorId) ?? null : null
  const doctorViewerOpenRef = useRef(false)
  doctorViewerOpenRef.current = openDoctor !== null

  if (!showDoctors && !showCompany && !facebookUrl) return null

  const iconButtonClass =
    "flex h-14 w-14 items-center justify-center rounded-2xl border border-[#00B0F0]/30 bg-[#E3F5FE] shadow-sm transition group-hover:border-[#00B0F0]/55 group-hover:bg-[#D2EEFC] group-active:scale-95 dark:border-[#00B0F0]/35 dark:bg-[#0E2A40] dark:group-hover:bg-[#133856]"
  const linkItemClass =
    "group flex w-[78px] flex-col items-center gap-1.5 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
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
          <span className={cn(iconButtonClass, "text-[#0B7FAD] dark:text-[#64D2FF]")}>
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
          <span className={cn(iconButtonClass, "text-[#0B7FAD] dark:text-[#64D2FF]")}>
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
          <span className={cn(iconButtonClass, "text-[#0B7FAD] dark:text-[#64D2FF]")}>
            <Facebook className={iconClass} strokeWidth={2.25} aria-hidden="true" />
          </span>
        </a>
      )}

      <DraftInfoViewer
        panel={openPanel}
        info={info}
        onClose={() => setOpenPanel(null)}
        onOpenDoctor={(doctor) => setOpenDoctorId(doctor.id)}
        childOverlayOpenRef={doctorViewerOpenRef}
      />
      <DraftDoctorViewer doctor={openDoctor} onClose={() => setOpenDoctorId(null)} />
    </section>
  )
}
