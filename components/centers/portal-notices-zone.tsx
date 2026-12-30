"use client"

import { BellRing, Info, Megaphone } from "lucide-react"
import { getActivePortalNotices, type DraftPortalNotice } from "@/lib/draft-highlights"
import { useLanguage } from "@/lib/language-context"
import { cn } from "@/lib/utils"
import { PortalZoneEmpty } from "@/components/centers/portal-zone-empty"

interface PortalNoticesZoneProps {
  notices: DraftPortalNotice[]
  className?: string
}

/** Large, prominent area for the important notices published from draft management. */
export function PortalNoticesZone({ notices, className }: PortalNoticesZoneProps) {
  const { t } = useLanguage()
  const activeNotices = getActivePortalNotices(notices)

  return (
    <section
      aria-labelledby="portal-zone-notices"
      className={cn(
        "relative flex flex-col rounded-[1.75rem] border border-border bg-card p-4 shadow-[0_18px_40px_-34px_rgba(41,46,129,0.55)] sm:p-6",
        className,
      )}
    >
      <header className="mb-4 flex items-start justify-between gap-3 sm:mb-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-navy text-brand-white ring-1 ring-brand-navy/25 sm:h-12 sm:w-12">
            <Megaphone className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={2.25} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2
              id="portal-zone-notices"
              className="text-lg font-extrabold leading-tight text-primary sm:text-xl"
            >
              {t("portal.noticesTitle")}
            </h2>
            <p className="mt-0.5 text-xs font-semibold leading-relaxed text-muted-foreground sm:text-[13px]">
              {t("portal.noticesHint")}
            </p>
          </div>
        </div>
        {activeNotices.length > 0 && (
          <span className="numeric shrink-0 rounded-full bg-brand-navy px-2.5 py-1 text-xs font-extrabold text-brand-white">
            {activeNotices.length}
          </span>
        )}
      </header>

      {activeNotices.length === 0 ? (
        <PortalZoneEmpty
          icon={Megaphone}
          message={t("portal.noticesEmpty")}
          hint={t("portal.noticesEmptyHint")}
          className="min-h-[170px] sm:min-h-[200px]"
        />
      ) : (
        <ul className="grid flex-1 gap-3 sm:gap-4">
          {activeNotices.map((notice) => {
            const isImportant = notice.kind === "important"
            return (
              <li
                key={notice.id}
                className={cn(
                  "flex items-start gap-4 rounded-2xl border p-4 sm:gap-5 sm:p-6",
                  isImportant
                    ? "border-brand-navy/25 bg-gradient-to-br from-brand-navy to-brand-navy-deep text-brand-white shadow-[0_26px_50px_-30px_rgba(41,46,129,0.9)]"
                    : "border-border bg-secondary/60 text-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl sm:h-14 sm:w-14",
                    isImportant
                      ? "bg-brand-cyan/20 text-brand-cyan ring-1 ring-brand-cyan/40"
                      : "bg-card text-primary ring-1 ring-brand-sky/35",
                  )}
                >
                  {isImportant ? (
                    <BellRing className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={2.1} aria-hidden="true" />
                  ) : (
                    <Info className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={2.1} aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      "text-[11px] font-extrabold tracking-wide",
                      isImportant ? "text-brand-cyan" : "text-accent-strong",
                    )}
                  >
                    {t(`portal.notice.kind.${notice.kind}`)}
                  </p>
                  {notice.title && (
                    <h3
                      className={cn(
                        "mt-1 text-pretty text-lg font-extrabold leading-snug sm:text-2xl",
                        isImportant ? "text-brand-white" : "text-primary",
                      )}
                      dir="auto"
                    >
                      {notice.title}
                    </h3>
                  )}
                  {notice.body && (
                    <p
                      className={cn(
                        "mt-1.5 whitespace-pre-wrap text-pretty text-sm font-medium leading-relaxed sm:text-base",
                        isImportant ? "text-brand-white/90" : "text-foreground/85",
                      )}
                      dir="auto"
                    >
                      {notice.body}
                    </p>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
