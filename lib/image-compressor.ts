/**
 * Client-side image compression utility
 * Compresses images to max 500KB and 1080px width before upload
 */

export interface CompressionOptions {
  maxWidthOrHeight?: number
  maxSizeKB?: number
  quality?: number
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
      img.crossOrigin = "anonymous"
      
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
  if (typeof document === "undefined") {
    throw new Error("Canvas API not available in server environment")
  }
  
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
 * Compresses multiple files in parallel
 */
export async function compressImages(
  files: File[],
  options: CompressionOptions = {},
  onProgress?: (completed: number, total: number) => void
): Promise<string[]> {
  const results: string[] = []
  const total = files.length
  let completed = 0
  
  // Process in batches of 3 to avoid memory issues
  const batchSize = 3
  for (let i = 0; i < files.length; i += batchSize) {
    const batch = files.slice(i, i + batchSize)
    const batchResults = await Promise.all(
      batch.map(file => compressImage(file, options))
    )
    results.push(...batchResults)
    completed += batch.length
    onProgress?.(completed, total)
  }
  
  return results
}

/**
 * Validates if a file is an image
 */
export function isValidImageFile(file: File): boolean {
  return file.type.startsWith("image/")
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
