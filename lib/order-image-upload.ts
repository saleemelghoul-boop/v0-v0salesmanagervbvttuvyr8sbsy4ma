import { compressImageToBlob, type BlobCompressionOptions } from "@/lib/image-compressor"
import { supabase } from "@/lib/supabase-client"

export const ORDER_IMAGES_BUCKET = "order-images"
export const ORDER_IMAGE_MAX_DIMENSION = 1280
export const ORDER_IMAGE_JPEG_QUALITY = 0.85

export const ORDER_IMAGE_COMPRESSION_OPTIONS: BlobCompressionOptions = {
  maxWidthOrHeight: ORDER_IMAGE_MAX_DIMENSION,
  maxSizeKB: 1024,
  quality: ORDER_IMAGE_JPEG_QUALITY,
  minQuality: 0.7,
}

export class OrderImageUploadError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "OrderImageUploadError"
  }
}

const ORDER_IMAGES_POLICY_HINT =
  "الصلاحيات المطلوبة: حاوية عامة (Public) باسم order-images في Supabase Storage مع سياسات على storage.objects تسمح للمستخدمين المسجلين بالرفع والتعديل (INSERT و UPDATE) وقراءة الصور (SELECT)."

function describeOrderImageUploadError(error: unknown): string {
  const raw = error instanceof Error ? error.message : typeof error === "string" ? error : ""
  const message = raw.trim() || "تعذر الاتصال بالتخزين"
  const lower = message.toLowerCase()

  if (lower.includes("bucket not found")) {
    return `فشل رفع الصورة: الحاوية order-images غير موجودة في Supabase Storage. أنشئ الحاوية واجعلها عامة (Public) ثم أعد المحاولة.\n${ORDER_IMAGES_POLICY_HINT}`
  }

  if (
    lower.includes("row-level security") ||
    lower.includes("row level security") ||
    lower.includes("security policy") ||
    lower.includes("unauthorized") ||
    lower.includes("not authorized") ||
    lower.includes("forbidden")
  ) {
    return `فشل رفع الصورة: الصلاحيات الحالية لا تسمح بالرفع إلى حاوية order-images.\n${ORDER_IMAGES_POLICY_HINT}\nتفاصيل الخطأ: ${message}`
  }

  return `فشل رفع الصورة إلى حاوية order-images: ${message}\n${ORDER_IMAGES_POLICY_HINT}`
}

export function getOrderImageUploadErrorMessage(error: unknown): string {
  if (error instanceof OrderImageUploadError) return error.message
  if (error instanceof Error && error.message) return error.message
  if (typeof error === "string" && error) return error
  return "فشل رفع الصورة إلى التخزين. تحقق من الاتصال ثم أعد المحاولة."
}

function sanitizeSegment(value: string): string {
  return (
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "image"
  )
}

/**
 * Builds a stable object path. Callers pass the record's stable key so
 * re-uploading over the same path replaces the existing file.
 */
export function buildOrderImagePath(folder: string, key: string): string {
  const cleanFolder = folder
    .split("/")
    .map((segment) => sanitizeSegment(segment))
    .filter(Boolean)
    .join("/")
  const cleanKey = sanitizeSegment(key)

  return `${cleanFolder}/${cleanKey}.jpg`
}

export function createOrderImageKey(prefix = "image"): string {
  const unique =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`

  return `${prefix}-${unique}`
}

function getObjectPathFromUrl(url: string | null | undefined): string | null {
  if (!url) return null

  try {
    const parsed = new URL(url)
    const markers = [
      `/storage/v1/object/public/${ORDER_IMAGES_BUCKET}/`,
      `/storage/v1/object/sign/${ORDER_IMAGES_BUCKET}/`,
      `/storage/v1/object/authenticated/${ORDER_IMAGES_BUCKET}/`,
    ]

    for (const marker of markers) {
      const index = parsed.pathname.indexOf(marker)
      if (index >= 0) {
        return decodeURIComponent(parsed.pathname.slice(index + marker.length))
      }
    }
  } catch {
    return null
  }

  return null
}

export function getOrderImagePathFromUrl(url: string | null | undefined): string | null {
  return getObjectPathFromUrl(url)
}

async function uploadCompressedImage(blob: Blob, path: string): Promise<string> {
  const { error } = await supabase.storage.from(ORDER_IMAGES_BUCKET).upload(path, blob, {
    contentType: "image/jpeg",
    cacheControl: "3600",
    upsert: true,
  })

  if (error) {
    throw new Error(error.message || "Failed to upload image")
  }

  const { data } = supabase.storage.from(ORDER_IMAGES_BUCKET).getPublicUrl(path)
  const separator = data.publicUrl.includes("?") ? "&" : "?"
  return `${data.publicUrl}${separator}v=${Date.now()}`
}

async function removeOrderImagePath(path: string): Promise<void> {
  const { error } = await supabase.storage.from(ORDER_IMAGES_BUCKET).remove([path])
  if (error) {
    throw error
  }
}

export async function deleteOrderImageByPath(path: string): Promise<void> {
  try {
    await removeOrderImagePath(path)
  } catch (error) {
    console.warn("[v0] Failed to delete order image:", error)
  }
}

export async function deleteOrderImageByUrl(url: string | null | undefined): Promise<void> {
  const path = getObjectPathFromUrl(url)
  if (path) {
    await deleteOrderImageByPath(path)
  }
}

type OrderImageRecord = { id?: string | null; images?: Array<string | null> | null }

// Accepts either a stored storage URL (public/sign/authenticated) or a raw
// bucket path such as "orders/123/order-abc/image.jpg". External URLs and
// legacy data: URLs return null so they are never treated as bucket objects.
function normalizeOrderImagePath(value: string | null | undefined): string | null {
  if (!value) return null
  const raw = value.trim()
  if (!raw) return null

  const fromUrl = getObjectPathFromUrl(raw)
  if (fromUrl) return fromUrl

  if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return null

  const withoutQuery = raw.split("?")[0].split("#")[0].replace(/^\/+/, "")
  if (!withoutQuery) return null

  try {
    return decodeURIComponent(withoutQuery)
  } catch {
    return withoutQuery
  }
}

async function collectReferencedOrderImagePaths(ignoredOrderIds: Set<string>): Promise<Set<string> | null> {
  const { data, error } = await supabase.from("orders").select("id, images")
  if (error) {
    console.warn("[v0] Could not verify order image references:", error)
    return null
  }

  const referenced = new Set<string>()
  for (const row of (data ?? []) as OrderImageRecord[]) {
    if (row.id && ignoredOrderIds.has(row.id)) continue
    for (const image of row.images ?? []) {
      const path = normalizeOrderImagePath(image)
      if (path) referenced.add(path)
    }
  }
  return referenced
}

async function collectCatalogImagePaths(): Promise<Set<string>> {
  const referenced = new Set<string>()
  const sources: Array<{ table: string; column: string }> = [
    { table: "products", column: "image_url" },
    { table: "product_groups", column: "image" },
  ]

  for (const source of sources) {
    try {
      const { data, error } = await supabase.from(source.table).select(source.column)
      if (error) continue
      for (const row of (data ?? []) as unknown as Array<Record<string, unknown>>) {
        const value = row[source.column]
        if (typeof value !== "string") continue
        const path = normalizeOrderImagePath(value)
        if (path) referenced.add(path)
      }
    } catch {
      // Catalog tables are optional in older deployments; order checks still apply.
    }
  }

  return referenced
}

export async function getOrderImagesForOrders(orderIds: Array<string | null | undefined>): Promise<string[]> {
  const ids = Array.from(new Set(orderIds.filter((id): id is string => Boolean(id))))
  if (ids.length === 0) return []

  try {
    const { data, error } = await supabase.from("orders").select("id, images").in("id", ids)
    if (error) {
      console.warn("[v0] Could not load order images for cleanup:", error)
      return []
    }

    return ((data ?? []) as OrderImageRecord[]).flatMap((row) =>
      (row.images ?? []).filter((image): image is string => typeof image === "string" && image.length > 0),
    )
  } catch (error) {
    console.warn("[v0] Could not load order images for cleanup:", error)
    return []
  }
}

/**
 * Deletes objects from order-images only when no other order (and no catalog
 * item) still references the same path. Orders whose images are external URLs,
 * data: URLs, or missing simply produce no paths. Never throws, so deleting an
 * old order can never fail because of storage cleanup.
 */
export async function deleteUnusedOrderImages(
  images: Array<string | null | undefined>,
  options: { ignoreOrderIds?: string[] } = {},
): Promise<void> {
  const paths = new Set<string>()
  for (const image of images) {
    const path = normalizeOrderImagePath(image)
    if (path) paths.add(path)
  }
  if (paths.size === 0) return

  const ignored = new Set(options.ignoreOrderIds ?? [])
  const orderReferences = await collectReferencedOrderImagePaths(ignored)
  if (!orderReferences) return

  const catalogReferences = await collectCatalogImagePaths()
  const removable = Array.from(paths).filter(
    (path) => !orderReferences.has(path) && !catalogReferences.has(path),
  )
  if (removable.length === 0) return

  try {
    const { error } = await supabase.storage.from(ORDER_IMAGES_BUCKET).remove(removable)
    if (error) throw error
  } catch (error) {
    console.warn("[v0] Failed to delete unused order images:", error)
  }
}

/**
 * Compresses an image (max 1280px, JPEG) and uploads it directly to the shared
 * order-images bucket, overwriting the same path (upsert). Throws
 * OrderImageUploadError when the upload does not complete; there is no data URL
 * fallback so a failed upload is never persisted into order or catalog records.
 */
export async function uploadOrderImage(file: File, path: string): Promise<string> {
  let blob: Blob

  try {
    blob = await compressImageToBlob(file, ORDER_IMAGE_COMPRESSION_OPTIONS)
  } catch (error) {
    console.error("[v0] order-images compression failed:", error)
    throw new OrderImageUploadError("تعذر تجهيز الصورة للرفع. تأكد أن الملف صورة صالحة ثم أعد المحاولة.")
  }

  try {
    return await uploadCompressedImage(blob, path)
  } catch (error) {
    console.error("[v0] order-images upload failed:", error)
    throw new OrderImageUploadError(describeOrderImageUploadError(error))
  }
}
