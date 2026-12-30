"use client"

import { useEffect, useState } from "react"
import { CalendarDays, Clock3 } from "lucide-react"
import { useLanguage } from "@/lib/language-context"

const DATE_FORMATTERS = {
  ar: new Intl.DateTimeFormat("ar-IQ-u-ca-gregory-nu-latn", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }),
  en: new Intl.DateTimeFormat("en-US-u-ca-gregory-nu-latn", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }),
} as const

const TIME_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

export function TopDateTimeBar() {
  const { language } = useLanguage()
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>

    const tick = () => {
      const current = new Date()
      setNow(current)
      timer = setTimeout(tick, 60_000 - (current.getTime() % 60_000) + 250)
    }

    const handleVisibilityChange = () => {
      if (document.hidden) return
      clearTimeout(timer)
      tick()
    }

    tick()
    document.addEventListener("visibilitychange", handleVisibilityChange)

    return () => {
      clearTimeout(timer)
      document.removeEventListener("visibilitychange", handleVisibilityChange)
    }
  }, [])

  const isArabic = language === "ar"

  return (
    <div
      dir={isArabic ? "rtl" : "ltr"}
      className="border-b border-brand-cyan/25 bg-brand-navy text-brand-white"
    >
      <div className="mx-auto flex h-7 max-w-7xl items-center justify-center gap-2 px-3 text-[11px] font-semibold leading-none sm:gap-3 sm:text-xs">
        {now ? (
          <>
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <CalendarDays
                className="h-3.5 w-3.5 shrink-0 text-brand-cyan"
                strokeWidth={2.2}
                aria-hidden="true"
              />
              <time dateTime={now.toISOString()} className="truncate">
                {DATE_FORMATTERS[isArabic ? "ar" : "en"].format(now)}
              </time>
            </span>
            <span className="h-3 w-px shrink-0 bg-brand-white/25" aria-hidden="true" />
            <span className="numeric inline-flex shrink-0 items-center gap-1.5">
              <Clock3
                className="h-3.5 w-3.5 text-brand-cyan"
                strokeWidth={2.2}
                aria-hidden="true"
              />
              <time dateTime={now.toISOString()}>{TIME_FORMATTER.format(now)}</time>
            </span>
          </>
        ) : (
          <span aria-hidden="true" className="h-3.5 w-40 rounded-sm bg-brand-white/15" />
        )}
      </div>
    </div>
  )
}
