import { supabase } from "./supabase-client"
import { PROMOTER_WHATSAPP_TYPE } from "./promoter-visits"
import {
  cloneDefaultPromoterWhatsAppSchedule,
  MAX_PROMOTER_WHATSAPP_TEXT_LENGTH,
  PROMOTER_WHATSAPP_SLOTS,
  type PromoterWhatsAppSchedule,
  type PromoterWhatsAppSlotId,
} from "./promoter-whatsapp-schedule"

export {
  buildPromoterWhatsAppShareUrl,
  DEFAULT_PROMOTER_WHATSAPP_SCHEDULE,
  getDueReminderSlots,
  getLocalDateKey,
  getPromoterWhatsAppSlot,
  getReminderKey,
  MAX_PROMOTER_WHATSAPP_TEXT_LENGTH,
  PROMOTER_WHATSAPP_CATCH_UP_MINUTES,
  PROMOTER_WHATSAPP_SLOTS,
  type PromoterWhatsAppCard,
  type PromoterWhatsAppSchedule,
  type PromoterWhatsAppSlotId,
} from "./promoter-whatsapp-schedule"

const SCHEDULE_PREFIX = "PW1:"

interface SchedulePayload {
  u: string
  c: Partial<Record<PromoterWhatsAppSlotId, { e: boolean; t: string }>>
}

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.slice(0, MAX_PROMOTER_WHATSAPP_TEXT_LENGTH) : ""
}

function parseScheduleRow(row: { message: string | null }): PromoterWhatsAppSchedule | null {
  if (!row.message?.startsWith(SCHEDULE_PREFIX)) return null
  try {
    const payload = JSON.parse(row.message.slice(SCHEDULE_PREFIX.length)) as Partial<SchedulePayload>
    const schedule = cloneDefaultPromoterWhatsAppSchedule()
    for (const slot of PROMOTER_WHATSAPP_SLOTS) {
      const saved = payload.c?.[slot.id]
      if (!saved) continue
      schedule[slot.id] = {
        enabled: saved.e === true,
        text: typeof saved.t === "string" ? cleanText(saved.t) : schedule[slot.id].text,
      }
    }
    return schedule
  } catch {
    return null
  }
}

function normalizeSchedule(input: PromoterWhatsAppSchedule): PromoterWhatsAppSchedule {
  const schedule = cloneDefaultPromoterWhatsAppSchedule()
  if (!input || typeof input !== "object") return schedule
  for (const slot of PROMOTER_WHATSAPP_SLOTS) {
    const card = input[slot.id]
    if (!card) continue
    schedule[slot.id] = {
      enabled: card.enabled === true,
      text: typeof card.text === "string" ? cleanText(card.text) : schedule[slot.id].text,
    }
  }
  return schedule
}

export async function getPromoterWhatsAppSchedule(): Promise<PromoterWhatsAppSchedule> {
  const { data, error } = await supabase
    .from("notifications")
    .select("id, message, created_at")
    .eq("type", PROMOTER_WHATSAPP_TYPE)
    .order("created_at", { ascending: false })

  if (error) {
    console.error("[v0] Error loading promoter WhatsApp schedule:", error)
    throw new Error("تعذر تحميل رسائل واتساب الدعاية. حاول مرة أخرى.")
  }

  for (const row of data || []) {
    const schedule = parseScheduleRow(row)
    if (schedule) return schedule
  }

  return cloneDefaultPromoterWhatsAppSchedule()
}

export async function savePromoterWhatsAppSchedule(
  input: PromoterWhatsAppSchedule,
): Promise<PromoterWhatsAppSchedule> {
  const next = normalizeSchedule(input)
  const payload: SchedulePayload = {
    u: new Date().toISOString(),
    c: Object.fromEntries(
      PROMOTER_WHATSAPP_SLOTS.map((slot) => [slot.id, { e: next[slot.id].enabled, t: next[slot.id].text }]),
    ) as SchedulePayload["c"],
  }
  const message = `${SCHEDULE_PREFIX}${JSON.stringify(payload)}`

  const { data: existingRows, error: readError } = await supabase
    .from("notifications")
    .select("id")
    .eq("type", PROMOTER_WHATSAPP_TYPE)

  if (readError) {
    console.error("[v0] Error reading promoter WhatsApp schedule:", readError)
    throw new Error("تعذر حفظ رسائل واتساب الدعاية. حاول مرة أخرى.")
  }

  if (existingRows && existingRows.length > 0) {
    const { error } = await supabase
      .from("notifications")
      .update({ message })
      .eq("type", PROMOTER_WHATSAPP_TYPE)

    if (error) {
      console.error("[v0] Error updating promoter WhatsApp schedule:", error)
      throw new Error("تعذر حفظ رسائل واتساب الدعاية. حاول مرة أخرى.")
    }
    return next
  }

  const { error } = await supabase.from("notifications").insert({
    type: PROMOTER_WHATSAPP_TYPE,
    message,
    is_read: true,
    user_id: null,
  })

  if (error) {
    console.error("[v0] Error creating promoter WhatsApp schedule:", error)
    throw new Error("تعذر حفظ رسائل واتساب الدعاية. حاول مرة أخرى.")
  }

  return next
}
