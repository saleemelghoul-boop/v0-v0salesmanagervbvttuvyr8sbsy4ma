export type OrderSource = "rep" | "dental_center"

export type OrderSourceFilter = OrderSource | "all"

/**
 * Normalizes explicit order source values, accepting the clinic alias so older
 * or externally-written rows still map to the dental center source.
 */
export function normalizeOrderSource(value: unknown): OrderSource | null {
  if (typeof value !== "string") return null
  const normalized = value.trim().toLowerCase()
  if (normalized === "rep" || normalized === "sales_rep") return "rep"
  if (normalized === "dental_center" || normalized === "clinic" || normalized === "center") {
    return "dental_center"
  }
  return null
}

export function resolveOrderSource(
  order: { sales_rep_id?: string | null; order_source?: unknown },
  centerAccountIds: ReadonlySet<string>,
): OrderSource {
  const explicit = normalizeOrderSource(order.order_source)
  if (explicit) return explicit
  return order.sales_rep_id && centerAccountIds.has(order.sales_rep_id) ? "dental_center" : "rep"
}
