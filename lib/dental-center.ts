import type { OrderLineItem } from "./database"

export const DENTAL_CENTER_ROLE = "dental_center" as const
export const CENTER_PROFILE_EMAIL_PREFIX = "dcprofile:"

export interface DentalCenterProfile {
  doctorName: string
  location: string
  address: string
}

const PROFILE_PREFIX = CENTER_PROFILE_EMAIL_PREFIX

/**
 * The database role check constraint only allows admin and sales_rep, so center
 * accounts are stored as sales reps tagged with a structured profile payload
 * in the email column and routed as dental centers by that tag.
 */
export function isDentalCenterAccount(
  account: { role?: string | null; email?: string | null } | null | undefined,
): boolean {
  if (!account) return false
  if (account.role === DENTAL_CENTER_ROLE) return true
  return account.role === "sales_rep" && typeof account.email === "string" && account.email.startsWith(PROFILE_PREFIX)
}

/**
 * The existing users table has no dedicated profile columns, so center-only
 * metadata is stored as structured text in the otherwise unused email column.
 */
export function serializeCenterProfile(profile: DentalCenterProfile): string {
  return `${PROFILE_PREFIX}${JSON.stringify({
    doctorName: profile.doctorName?.trim() || "",
    location: profile.location?.trim() || "",
    address: profile.address?.trim() || "",
  })}`
}

export function parseCenterProfile(raw?: string | null): DentalCenterProfile {
  const empty: DentalCenterProfile = { doctorName: "", location: "", address: "" }
  if (!raw || !raw.startsWith(PROFILE_PREFIX)) return empty

  try {
    const parsed = JSON.parse(raw.slice(PROFILE_PREFIX.length))
    return {
      doctorName: typeof parsed?.doctorName === "string" ? parsed.doctorName : "",
      location: typeof parsed?.location === "string" ? parsed.location : "",
      address: typeof parsed?.address === "string" ? parsed.address : "",
    }
  } catch {
    return empty
  }
}

export function formatDl(amount: number | null | undefined): string {
  const value = typeof amount === "number" && Number.isFinite(amount) ? amount : 0
  return `${value.toFixed(2)} DL`
}

export function parseCenterOrderItems(raw: unknown): OrderLineItem[] {
  let source: unknown = raw

  if (typeof source === "string") {
    try {
      source = JSON.parse(source)
    } catch {
      return []
    }
  }

  if (!Array.isArray(source)) return []

  return source
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .map((item) => {
      const quantity = Number(item.quantity)
      const price = Number(item.price)
      const mixedQuantities = Array.isArray(item.mixedQuantities)
        ? item.mixedQuantities
            .filter((part): part is Record<string, unknown> => Boolean(part) && typeof part === "object")
            .map((part) => ({
              label: typeof part.label === "string" ? part.label : "",
              code: typeof part.code === "string" && part.code ? part.code : undefined,
              quantity: Math.max(0, Number(part.quantity) || 0),
            }))
            .filter((part) => part.label || part.code)
        : undefined

      return {
        productId: typeof item.productId === "string" ? item.productId : "",
        name: typeof item.name === "string" ? item.name : "",
        code: typeof item.code === "string" && item.code ? item.code : undefined,
        unit: typeof item.unit === "string" && item.unit ? item.unit : undefined,
        quantity: Number.isFinite(quantity) ? Math.max(0, quantity) : 0,
        price: Number.isFinite(price) ? price : undefined,
        variantLabel: typeof item.variantLabel === "string" && item.variantLabel ? item.variantLabel : undefined,
        variantCode: typeof item.variantCode === "string" && item.variantCode ? item.variantCode : undefined,
        mixedQuantities: mixedQuantities && mixedQuantities.length > 0 ? mixedQuantities : undefined,
      }
    })
    .filter((item) => item.productId || item.name)
}

export function getIndicativeTotal(items: OrderLineItem[]): number {
  return items.reduce((total, item) => {
    if (item.quantity <= 0) return total
    return total + (Number.isFinite(item.price) ? Number(item.price) : 0) * item.quantity
  }, 0)
}
