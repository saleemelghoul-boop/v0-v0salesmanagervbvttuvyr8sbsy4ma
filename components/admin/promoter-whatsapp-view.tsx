"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import useSWR from "swr"
import { BellRing, Check, Clock3, Loader2, MessageCircle } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { showLocalNotification } from "@/lib/browser-notifications"
import {
  buildPromoterWhatsAppShareUrl,
  DEFAULT_PROMOTER_WHATSAPP_SCHEDULE,
  getDueReminderSlots,
  getLocalDateKey,
  getPromoterWhatsAppSchedule,
  getPromoterWhatsAppSlot,
  getReminderKey,
  MAX_PROMOTER_WHATSAPP_TEXT_LENGTH,
  PROMOTER_WHATSAPP_SLOTS,
  savePromoterWhatsAppSchedule,
  type PromoterWhatsAppSchedule,
  type PromoterWhatsAppSlotId,
} from "@/lib/promoter-whatsapp"
import { cn } from "@/lib/utils"

type SaveState = "idle" | "saving" | "saved" | "error"

const FIRED_REMINDERS_STORAGE_PREFIX = "foramen_promoter_whatsapp_fired_"
const REMINDER_CHECK_INTERVAL_MS = 15000

function firedStorageKey(dateKey: string) {
  return `${FIRED_REMINDERS_STORAGE_PREFIX}${dateKey}`
}

function readFiredKeys(dateKey: string): Set<string> {
  try {
    const raw = window.localStorage.getItem(firedStorageKey(dateKey))
    const parsed = raw ? JSON.parse(raw) : null
    return new Set(Array.isArray(parsed) ? parsed.filter((key): key is string => typeof key === "string") : [])
  } catch {
    return new Set()
  }
}

function writeFiredKeys(dateKey: string, keys: Set<string>) {
  try {
    window.localStorage.setItem(firedStorageKey(dateKey), JSON.stringify(Array.from(keys)))
  } catch {
    // Reminder de-duplication is best-effort when storage is unavailable.
  }
}

export function PromoterWhatsAppView() {
  const { data, isLoading, mutate } = useSWR("promoter-whatsapp-schedule", getPromoterWhatsAppSchedule, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
  })

  const [cards, setCards] = useState<PromoterWhatsAppSchedule>(DEFAULT_PROMOTER_WHATSAPP_SCHEDULE)
  const [saveState, setSaveState] = useState<SaveState>("idle")
  const [dueSlots, setDueSlots] = useState<ReadonlySet<PromoterWhatsAppSlotId>>(new Set())

  const cardsRef = useRef(cards)
  const hydratedRef = useRef(false)
  const dirtyRef = useRef(false)
  const saveTimerRef = useRef<number | null>(null)
  const pendingRef = useRef<PromoterWhatsAppSchedule | null>(null)
  const saveChainRef = useRef<Promise<unknown>>(Promise.resolve())

  useEffect(() => {
    if (!data || hydratedRef.current || dirtyRef.current) return
    hydratedRef.current = true
    cardsRef.current = data
    setCards(data)
  }, [data])

  const flushSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    const next = pendingRef.current
    if (!next) return
    pendingRef.current = null
    setSaveState("saving")

    const request = saveChainRef.current.then(() => savePromoterWhatsAppSchedule(next))
    saveChainRef.current = request.catch(() => undefined)
    request
      .then((saved) => {
        if (pendingRef.current) return
        setSaveState("saved")
        void mutate(saved, { revalidate: false })
      })
      .catch((error) => {
        console.error("[v0] Error saving promoter WhatsApp schedule:", error)
        setSaveState("error")
        toast.error("تعذر حفظ التعديلات. حاول مرة أخرى.")
      })
  }, [mutate])

  const queueSave = useCallback(
    (next: PromoterWhatsAppSchedule) => {
      pendingRef.current = next
      setSaveState("saving")
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = window.setTimeout(flushSave, 600)
    },
    [flushSave],
  )

  const updateCard = (slotId: PromoterWhatsAppSlotId, patch: Partial<PromoterWhatsAppSchedule[PromoterWhatsAppSlotId]>) => {
    const next: PromoterWhatsAppSchedule = {
      ...cardsRef.current,
      [slotId]: { ...cardsRef.current[slotId], ...patch },
    }
    cardsRef.current = next
    dirtyRef.current = true
    hydratedRef.current = true
    setCards(next)
    queueSave(next)
  }

  // Save anything still pending when the admin leaves the view.
  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current)
        saveTimerRef.current = null
      }
      const pending = pendingRef.current
      pendingRef.current = null
      if (pending) {
        void savePromoterWhatsAppSchedule(pending).catch((error) => {
          console.error("[v0] Error saving pending promoter WhatsApp schedule:", error)
        })
      }
    }
  }, [])

  // Reminder timer: reminds once per enabled slot per day on this device.
  useEffect(() => {
    const checkReminders = () => {
      if (!hydratedRef.current) return
      const now = new Date()
      const dateKey = getLocalDateKey(now)
      const firedKeys = readFiredKeys(dateKey)
      const due = getDueReminderSlots(now, cardsRef.current, firedKeys)
      if (due.length === 0) return

      for (const slotId of due) {
        firedKeys.add(getReminderKey(dateKey, slotId))
      }
      writeFiredKeys(dateKey, firedKeys)
      setDueSlots((previous) => {
        const next = new Set(previous)
        for (const slotId of due) next.add(slotId)
        return next
      })

      for (const slotId of due) {
        const slot = getPromoterWhatsAppSlot(slotId)
        const text = cardsRef.current[slotId].text.trim()
        const shareUrl = buildPromoterWhatsAppShareUrl(text)

        toast.info(`حان موعد رسالة واتساب الدعاية (${slot.label})`, {
          description: text.length > 120 ? `${text.slice(0, 120)}…` : text,
          duration: 15000,
          action: shareUrl
            ? {
                label: "فتح واتساب",
                onClick: () => window.open(shareUrl, "_blank", "noopener,noreferrer"),
              }
            : undefined,
        })

        void showLocalNotification(`واتساب الدعاية — ${slot.label}`, {
          body: text || "حان موعد إرسال رسالة مندوبي الدعاية",
          tag: `promoter-whatsapp-${slotId}`,
          data: { url: "/" },
        })
      }
    }

    checkReminders()
    const interval = window.setInterval(checkReminders, REMINDER_CHECK_INTERVAL_MS)
    return () => window.clearInterval(interval)
  }, [])

  return (
    <section className="space-y-5" aria-labelledby="promoter-whatsapp-title">
      <header className="rounded-2xl border-2 border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 sm:gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-strong ring-1 ring-accent/20">
              <MessageCircle className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="promoter-whatsapp-title" className="text-lg font-extrabold text-foreground sm:text-xl">
                واتساب الدعاية
              </h2>
              <p className="mt-1 text-pretty text-xs font-medium leading-relaxed text-muted-foreground sm:text-sm">
                رسائل جاهزة لمندوبي الدعاية فقط، مرتبة حسب مواعيد اليوم. عدّل النص، وشغّل التنبيه عند الموعد، ثم افتح
                واتساب بالنص الجاهز وأرسله يدوياً — لا يوجد إرسال آلي.
              </p>
            </div>
          </div>
          <SaveStatus isLoading={isLoading} saveState={saveState} />
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        {PROMOTER_WHATSAPP_SLOTS.map((slot) => {
          const card = cards[slot.id]
          const isDue = dueSlots.has(slot.id)
          const shareUrl = buildPromoterWhatsAppShareUrl(card.text)
          const textId = `promoter-whatsapp-text-${slot.id}`
          const switchId = `promoter-whatsapp-switch-${slot.id}`
          const titleId = `promoter-whatsapp-title-${slot.id}`

          return (
            <article
              key={slot.id}
              aria-labelledby={titleId}
              className={cn(
                "flex flex-col gap-4 rounded-2xl border-2 bg-card p-4 shadow-sm transition-colors sm:p-5",
                isDue ? "border-accent ring-2 ring-accent/25" : "border-border",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-colors",
                      isDue ? "bg-accent text-accent-foreground" : "bg-accent-soft text-accent-strong",
                    )}
                  >
                    <Clock3 className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 id={titleId} className="text-base font-extrabold leading-tight text-primary">
                      {slot.label}
                    </h3>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                      {isDue ? (
                        <>
                          <BellRing className="h-3.5 w-3.5 text-accent-strong" aria-hidden="true" />
                          حان موعد الإرسال الآن
                        </>
                      ) : card.enabled ? (
                        "التنبيه مفعّل عند هذا الموعد"
                      ) : (
                        "التنبيه متوقف"
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Switch
                    id={switchId}
                    checked={card.enabled}
                    onCheckedChange={(checked) => updateCard(slot.id, { enabled: checked })}
                    aria-label={`تنبيه عند موعد ${slot.label}`}
                  />
                  <Label htmlFor={switchId} className="cursor-pointer text-xs font-semibold text-foreground">
                    تنبيه عند الموعد
                  </Label>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={textId} className="text-xs font-semibold text-muted-foreground">
                  النص القابل للتعديل
                </Label>
                <Textarea
                  id={textId}
                  value={card.text}
                  onChange={(event) => updateCard(slot.id, { text: event.target.value })}
                  maxLength={MAX_PROMOTER_WHATSAPP_TEXT_LENGTH}
                  rows={4}
                  placeholder="اكتب نص الرسالة الجاهزة..."
                  className="min-h-24 resize-y bg-background leading-relaxed"
                />
              </div>

              <div className="mt-auto flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[11px] font-medium leading-relaxed text-muted-foreground">
                  يُفتح واتساب بالنص الجاهز لاختيار المندوب وإرساله يدوياً.
                </p>
                {shareUrl ? (
                  <Button asChild size="sm" className="w-full gap-2 sm:w-auto">
                    <a href={shareUrl} target="_blank" rel="noopener noreferrer">
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      فتح واتساب
                    </a>
                  </Button>
                ) : (
                  <Button type="button" size="sm" disabled className="w-full gap-2 sm:w-auto">
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    فتح واتساب
                  </Button>
                )}
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}

function SaveStatus({ isLoading, saveState }: { isLoading: boolean; saveState: SaveState }) {
  const baseClass =
    "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ring-inset"

  if (isLoading) {
    return (
      <span className={cn(baseClass, "bg-secondary text-secondary-foreground ring-border")} role="status">
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        جاري التحميل...
      </span>
    )
  }

  if (saveState === "saving") {
    return (
      <span className={cn(baseClass, "bg-secondary text-secondary-foreground ring-border")} role="status">
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        جاري الحفظ...
      </span>
    )
  }

  if (saveState === "error") {
    return (
      <span className={cn(baseClass, "bg-destructive/10 text-destructive ring-destructive/25")} role="alert">
        تعذر الحفظ
      </span>
    )
  }

  if (saveState === "saved") {
    return (
      <span className={cn(baseClass, "bg-accent-soft text-accent-strong ring-accent/25")} role="status">
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        تم حفظ التعديلات
      </span>
    )
  }

  return (
    <span className={cn(baseClass, "bg-accent-soft text-accent-strong ring-accent/25")}>
      <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
      التنبيهات تعمل على هذا الجهاز
    </span>
  )
}
