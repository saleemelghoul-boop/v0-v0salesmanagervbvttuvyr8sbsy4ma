const GROUP_IMAGE_BASE = "/images/foramen-groups"

export const FORAMEN_GROUP_IMAGES = {
  gingival: `${GROUP_IMAGE_BASE}/gingival.webp`,
  "post-surgery": `${GROUP_IMAGE_BASE}/post-surgery.webp`,
  herbal: `${GROUP_IMAGE_BASE}/herbal.webp`,
  whitening: `${GROUP_IMAGE_BASE}/whitening.webp`,
  charcoal: `${GROUP_IMAGE_BASE}/charcoal.webp`,
  sensitive: `${GROUP_IMAGE_BASE}/sensitive.webp`,
  orthodontic: `${GROUP_IMAGE_BASE}/orthodontic.webp`,
  "junior-kids": `${GROUP_IMAGE_BASE}/junior-kids.webp`,
  halitosis: `${GROUP_IMAGE_BASE}/halitosis.webp`,
  anticaries: `${GROUP_IMAGE_BASE}/anticaries.webp`,
  "electrical-toothbrush": `${GROUP_IMAGE_BASE}/electrical-toothbrush.webp`,
  toothbrushes: `${GROUP_IMAGE_BASE}/toothbrushes.webp`,
  "junior-gifts": `${GROUP_IMAGE_BASE}/junior-gifts.webp`,
  "dental-flosses": `${GROUP_IMAGE_BASE}/dental-flosses.webp`,
  "interdental-brushes": `${GROUP_IMAGE_BASE}/interdental-brushes.webp`,
  prosthesis: `${GROUP_IMAGE_BASE}/prosthesis.webp`,
} as const

export type ForamenGroupImageKey = keyof typeof FORAMEN_GROUP_IMAGES

const GROUP_IMAGE_MATCHERS: ReadonlyArray<readonly [ForamenGroupImageKey, RegExp]> = [
  ["junior-gifts", /\bjunior\s+gifts?\b/],
  ["junior-kids", /\bjunior\b.*\bkids?\b|\bkids?\b/],
  ["electrical-toothbrush", /\belectrical\b/],
  ["toothbrushes", /\btoothbrush(?:es)?\b/],
  ["dental-flosses", /\bfloss(?:es)?\b/],
  ["interdental-brushes", /\binterdental\b/],
  ["prosthesis", /\bpros?thesis\b/],
  ["gingival", /\bgingival\b/],
  ["post-surgery", /\bpost[\s-]*surgery\b/],
  ["herbal", /\bherbal\b/],
  ["whitening", /\bwhitening\b/],
  ["charcoal", /\bcharcoal\b/],
  ["sensitive", /\bsensitive\b/],
  ["orthodontic", /\borthodontic\b/],
  ["halitosis", /\bhalitosis\b/],
  ["anticaries", /\banti[\s-]*caries\b/],
]

/**
 * Resolves a product group name (including numbered names such as
 * "10. Herbal" or "6. Gingival (Pharma)") to its catalog photo.
 */
export function getForamenGroupImage(groupName?: string | null): string | null {
  const normalized = groupName?.trim().toLowerCase()
  if (!normalized) return null

  const matcher = GROUP_IMAGE_MATCHERS.find(([, pattern]) => pattern.test(normalized))
  return matcher ? FORAMEN_GROUP_IMAGES[matcher[0]] : null
}
