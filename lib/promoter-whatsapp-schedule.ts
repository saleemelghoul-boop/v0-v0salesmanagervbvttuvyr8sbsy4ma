export const PROMOTER_WHATSAPP_SLOTS = [
  { id: "slot-10", hour: 10, minute: 0, label: "10 ص" },
  { id: "slot-13", hour: 13, minute: 0, label: "1 م" },
  { id: "slot-18", hour: 18, minute: 0, label: "6 م" },
  { id: "slot-22", hour: 22, minute: 0, label: "10 م" },
] as const

export type PromoterWhatsAppSlotId = (typeof PROMOTER_WHATSAPP_SLOTS)[number]["id"]

export interface PromoterWhatsAppCard {
  enabled: boolean
  text: string
}

export type PromoterWhatsAppSchedule = Record<PromoterWhatsAppSlotId, PromoterWhatsAppCard>

export const MAX_PROMOTER_WHATSAPP_TEXT_LENGTH = 1200
// If the browser throttles timers or the tab was closed, still remind within this window after the slot.
export const PROMOTER_WHATSAPP_CATCH_UP_MINUTES = 15

export const DEFAULT_PROMOTER_WHATSAPP_SCHEDULE: PromoterWhatsAppSchedule = {
  "slot-10": {
    enabled: false,
    text: "صباح الخير،\nتذكير بسيط: لا تنسَ تسجيل زياراتك اليومية من صفحة مندوبي الدعاية.\nبالتوفيق.",
  },
  "slot-13": {
    enabled: false,
    text: "طاب يومك،\nتذكير بمنتصف اليوم: سجّل زياراتك حتى الآن من صفحة مندوبي الدعاية مع الموقع الصحيح.",
  },
  "slot-18": {
    enabled: false,
    text: "مساء الخير،\nتذكير مسائي: راجع زيارات اليوم وسجّل أي زيارة متبقية قبل نهاية الدوام.",
  },
  "slot-22": {
    enabled: false,
    text: "مساء الخير،\nآخر تذكير لليوم: أكمل تسجيل زياراتك من صفحة مندوبي الدعاية.\nشكراً لجهودك.",
  },
}

export function cloneDefaultPromoterWhatsAppSchedule(): PromoterWhatsAppSchedule {
  return {
    "slot-10": { ...DEFAULT_PROMOTER_WHATSAPP_SCHEDULE["slot-10"] },
    "slot-13": { ...DEFAULT_PROMOTER_WHATSAPP_SCHEDULE["slot-13"] },
    "slot-18": { ...DEFAULT_PROMOTER_WHATSAPP_SCHEDULE["slot-18"] },
    "slot-22": { ...DEFAULT_PROMOTER_WHATSAPP_SCHEDULE["slot-22"] },
  }
}

export function getPromoterWhatsAppSlot(slotId: PromoterWhatsAppSlotId) {
  return PROMOTER_WHATSAPP_SLOTS.find((slot) => slot.id === slotId) ?? PROMOTER_WHATSAPP_SLOTS[0]
}

// Opens WhatsApp's own share window with the prepared text; the admin picks the
// promoter chat and presses send manually. No API call or automatic sending.
export function buildPromoterWhatsAppShareUrl(text: string): string {
  const clean = text.trim()
  return clean ? `https://wa.me/?text=${encodeURIComponent(clean)}` : ""
}

export function getLocalDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function getReminderKey(dateKey: string, slotId: PromoterWhatsAppSlotId): string {
  return `${dateKey}:${slotId}`
}

export function getDueReminderSlots(
  now: Date,
  schedule: PromoterWhatsAppSchedule,
  firedKeys: ReadonlySet<string>,
): PromoterWhatsAppSlotId[] {
  const dateKey = getLocalDateKey(now)
  const minutesNow = now.getHours() * 60 + now.getMinutes()
  const due: PromoterWhatsAppSlotId[] = []

  for (const slot of PROMOTER_WHATSAPP_SLOTS) {
    if (!schedule[slot.id]?.enabled) continue
    if (firedKeys.has(getReminderKey(dateKey, slot.id))) continue
    const minutesSinceSlot = minutesNow - (slot.hour * 60 + slot.minute)
    if (minutesSinceSlot >= 0 && minutesSinceSlot <= PROMOTER_WHATSAPP_CATCH_UP_MINUTES) {
      due.push(slot.id)
    }
  }

  return due
}
