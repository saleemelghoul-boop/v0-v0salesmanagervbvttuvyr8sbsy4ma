import { blobToDataUrl, compressImageToBlob, type BlobCompressionOptions } from "@/lib/image-compressor"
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

export async function uploadOrderImage(file: File, path: string): Promise<string> {
  const blob = await compressImageToBlob(file, ORDER_IMAGE_COMPRESSION_OPTIONS)
  return uploadCompressedImage(blob, path)
}

/**
 * Uploads a compressed JPEG to the shared order-images bucket. If storage is
 * unavailable, it falls back to a compressed data URL so the form still works.
 */
export async function uploadOrderImageWithFallback(
  file: File,
  path: string,
): Promise<string> {
  const blob = await compressImageToBlob(file, ORDER_IMAGE_COMPRESSION_OPTIONS)

  try {
    return await uploadCompressedImage(blob, path)
  } catch (error) {
    console.error("[v0] order-images upload failed; storing compressed image instead:", error)
    return blobToDataUrl(blob)
  }
}
