/**
 * Client-side image compression utility
 * Compresses images to max 500KB and 1080px width before upload
 */

export interface CompressionOptions {
  maxWidthOrHeight?: number
  maxSizeKB?: number
  quality?: number
}

export interface BlobCompressionOptions extends CompressionOptions {
  minQuality?: number
}

const DEFAULT_OPTIONS: Required<CompressionOptions> = {
  maxWidthOrHeight: 1080,
  maxSizeKB: 500,
  quality: 0.8,
}

/**
 * Compresses an image file and returns a base64 string
 * Target: 200KB-500KB, max 1080px width/height
 */
export async function compressImage(
  file: File,
  options: CompressionOptions = {}
): Promise<string> {
  const opts = { ...DEFAULT_OPTIONS, ...options }
  
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    
    reader.onload = (e) => {
      const img = new Image()
      // FileReader returns a data URL. Do not set crossOrigin for local data
      // URLs because some mobile browsers reject the image before canvas load.
      
      img.onload = () => {
        try {
          const result = compressImageElement(img, opts)
          resolve(result)
        } catch (error) {
          reject(error)
        }
      }
      
      img.onerror = () => {
        reject(new Error("Failed to load image"))
      }
      
      img.src = e.target?.result as string
    }
    
    reader.onerror = () => {
      reject(new Error("Failed to read file"))
    }
    
    reader.readAsDataURL(file)
  })
}

/**
 * Compresses an image element to meet size requirements
 */
function compressImageElement(
  img: HTMLImageElement,
  options: Required<CompressionOptions>
): string {
  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d")
  
  if (!ctx) {
    throw new Error("Failed to get canvas context")
  }
  
  // Calculate new dimensions maintaining aspect ratio
  let { width, height } = img
  const maxDim = options.maxWidthOrHeight
  
  if (width > maxDim || height > maxDim) {
    if (width > height) {
      height = Math.round((height * maxDim) / width)
      width = maxDim
    } else {
      width = Math.round((width * maxDim) / height)
      height = maxDim
    }
  }
  
  canvas.width = width
  canvas.height = height
  
  // Draw image with high quality
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(img, 0, 0, width, height)
  
  // Iteratively reduce quality until under size limit
  let quality = options.quality
  let result = canvas.toDataURL("image/jpeg", quality)
  let sizeKB = getBase64SizeKB(result)
  
  // Reduce quality if still too large (minimum quality 0.3)
  while (sizeKB > options.maxSizeKB && quality > 0.3) {
    quality -= 0.1
    result = canvas.toDataURL("image/jpeg", quality)
    sizeKB = getBase64SizeKB(result)
  }
  
  // If still too large, reduce dimensions further
  if (sizeKB > options.maxSizeKB) {
    const scaleFactor = Math.sqrt(options.maxSizeKB / sizeKB)
    const newWidth = Math.round(width * scaleFactor)
    const newHeight = Math.round(height * scaleFactor)
    
    canvas.width = newWidth
    canvas.height = newHeight
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = "high"
    ctx.drawImage(img, 0, 0, newWidth, newHeight)
    
    result = canvas.toDataURL("image/jpeg", 0.7)
  }
  
  return result
}

/**
 * Gets the size in KB of a base64 string
 */
function getBase64SizeKB(base64: string): number {
  // Remove data URL prefix
  const base64Data = base64.split(",")[1] || base64
  // Calculate byte size (base64 is ~4/3 of original size)
  const sizeBytes = (base64Data.length * 3) / 4
  return sizeBytes / 1024
}

/**
 * Compresses multiple files in parallel with optimized batching
 */
export async function compressImages(
  files: File[],
  options: CompressionOptions = {},
  onProgress?: (completed: number, total: number) => void
): Promise<string[]> {
  const results: Array<string | null> = new Array(files.length).fill(null)
  const total = files.length
  let completed = 0
  
  // Determine optimal batch size based on available memory
  // Use larger batches (6-8) for faster processing on devices with enough memory
  const availableMemory = (navigator as any).deviceMemory || 4
  const batchSize = Math.min(8, Math.max(4, Math.ceil(availableMemory / 2)))
  
  // Create promise array for all files to process in parallel batches
  const promises: Promise<void>[] = []
  
  for (let i = 0; i < files.length; i += batchSize) {
    const batchPromise = (async () => {
      const batch = files.slice(i, Math.min(i + batchSize, files.length))
      const batchStartIndex = i
      
      try {
        const batchResults = await Promise.all(
          batch.map(file => compressImage(file, options))
        )
        
        batchResults.forEach((result, idx) => {
          results[batchStartIndex + idx] = result
          completed++
          onProgress?.(completed, total)
        })
      } catch (error) {
        console.error("[v0] Batch compression error:", error)
        // Mark failed images as null and continue
        batch.forEach((_, idx) => {
          completed++
          onProgress?.(completed, total)
        })
      }
    })()
    
    promises.push(batchPromise)
  }
  
  // Wait for all batches to complete
  await Promise.all(promises)
  
  // Filter out any null results (failed compressions)
  return results.filter((r): r is string => r !== null)
}

/**
 * Validates if a file is an image
 */
export function isValidImageFile(file: File): boolean {
  return file.type.startsWith("image/")
}

const DEFAULT_BLOB_OPTIONS: Required<BlobCompressionOptions> = {
  maxWidthOrHeight: 1280,
  maxSizeKB: 1024,
  quality: 0.85,
  minQuality: 0.7,
}

function loadImageFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = (event) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error("Failed to load image"))
      img.src = event.target?.result as string
    }

    reader.onerror = () => {
      reject(new Error("Failed to read file"))
    }

    reader.readAsDataURL(file)
  })
}

function getScaledDimensions(width: number, height: number, maxDimension: number) {
  if (width <= maxDimension && height <= maxDimension) {
    return { width, height }
  }

  if (width > height) {
    return { width: maxDimension, height: Math.round((height * maxDimension) / width) }
  }

  return { width: Math.round((width * maxDimension) / height), height: maxDimension }
}

function encodeCanvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob)
        } else {
          reject(new Error("Failed to encode image"))
        }
      },
      "image/jpeg",
      quality,
    )
  })
}

function drawImageToCanvas(
  img: HTMLImageElement,
  width: number,
  height: number,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d")

  if (!ctx) {
    throw new Error("Failed to get canvas context")
  }

  canvas.width = width
  canvas.height = height
  // White background keeps transparent PNGs readable once converted to JPEG.
  ctx.fillStyle = "#ffffff"
  ctx.fillRect(0, 0, width, height)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(img, 0, 0, width, height)

  return canvas
}

/**
 * Compresses an image file into a JPEG blob while keeping a minimum quality
 * floor so text and handwritten numbers stay readable.
 */
export async function compressImageToBlob(
  file: File,
  options: BlobCompressionOptions = {},
): Promise<Blob> {
  if (!isValidImageFile(file)) {
    throw new Error("Invalid image file")
  }

  const opts = { ...DEFAULT_BLOB_OPTIONS, ...options }
  const img = await loadImageFile(file)
  const dimensions = getScaledDimensions(img.width, img.height, opts.maxWidthOrHeight)
  let canvas = drawImageToCanvas(img, dimensions.width, dimensions.height)

  let quality = opts.quality
  let blob = await encodeCanvasToJpeg(canvas, quality)

  while (blob.size / 1024 > opts.maxSizeKB && quality > opts.minQuality) {
    quality = Math.max(opts.minQuality, Number((quality - 0.05).toFixed(2)))
    blob = await encodeCanvasToJpeg(canvas, quality)
  }

  if (blob.size / 1024 > opts.maxSizeKB) {
    const scale = Math.max(0.5, Math.sqrt(opts.maxSizeKB / (blob.size / 1024)))
    canvas = drawImageToCanvas(
      img,
      Math.max(1, Math.round(dimensions.width * scale)),
      Math.max(1, Math.round(dimensions.height * scale)),
    )
    blob = await encodeCanvasToJpeg(canvas, opts.minQuality)
  }

  return blob
}

/**
 * Compresses an image file and returns a JPEG File ready for upload.
 */
export async function compressImageFile(
  file: File,
  options: BlobCompressionOptions = {},
): Promise<File> {
  const blob = await compressImageToBlob(file, options)
  const baseName = file.name.replace(/\.[^/.]+$/, "") || "image"

  return new File([blob], `${baseName}.jpg`, {
    type: "image/jpeg",
    lastModified: Date.now(),
  })
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error("Failed to read image"))
    reader.readAsDataURL(blob)
  })
}

/**
 * Gets estimated compressed size info for display
 */
export function getFileSizeInfo(file: File): string {
  const sizeMB = file.size / (1024 * 1024)
  if (sizeMB > 1) {
    return `${sizeMB.toFixed(1)}MB - سيتم ضغطها`
  }
  return `${(file.size / 1024).toFixed(0)}KB`
}
