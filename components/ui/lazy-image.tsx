"use client"

import { useState, useRef, useEffect, memo, useCallback } from "react"
import { cn } from "@/lib/utils"
import { ImageLightbox } from "./image-lightbox"

interface LazyImageProps {
  src: string
  alt: string
  className?: string
  onClick?: () => void
  placeholder?: string
  enableLightbox?: boolean
}

/**
 * Lazy loading image component using Intersection Observer
 * Only loads images when they become visible in the viewport
 */
export const LazyImage = memo(function LazyImage({
  src,
  alt,
  className,
  onClick,
  placeholder = "/placeholder.svg",
  enableLightbox = true,
}: LazyImageProps) {
  const [isLoaded, setIsLoaded] = useState(false)
  const [isInView, setIsInView] = useState(false)
  const [hasError, setHasError] = useState(false)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const imgRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsInView(true)
          observer.disconnect()
        }
      },
      {
        rootMargin: "100px", // Start loading 100px before visible
        threshold: 0.01,
      }
    )

    if (imgRef.current) {
      observer.observe(imgRef.current)
    }

    return () => observer.disconnect()
  }, [])

  const handleLoad = () => {
    setIsLoaded(true)
  }

  const handleError = () => {
    setHasError(true)
    setIsLoaded(true)
  }

  const normalizedSrc = typeof src === "string" ? src.trim() : ""
  const imageSource = normalizedSrc || placeholder

  const handleImageClick = useCallback(() => {
    if (enableLightbox && !hasError) {
      setLightboxOpen(true)
    }
    onClick?.()
  }, [enableLightbox, hasError, onClick])

  return (
    <>
      <div
        ref={imgRef}
        className={cn(
          "relative overflow-hidden bg-muted",
          className,
          enableLightbox && !hasError && "cursor-pointer"
        )}
        onClick={handleImageClick}
      >
        {/* Placeholder/skeleton while loading */}
        {!isLoaded && (
          <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-muted via-muted-foreground/10 to-muted" />
        )}
        
        {/* Actual image - only rendered when in view */}
        {isInView && (
          <img
          src={hasError ? placeholder : imageSource}
          alt={alt}
          className={cn(
            "h-full w-full object-cover transition-opacity duration-300",
            isLoaded ? "opacity-100" : "opacity-0",
            enableLightbox && !hasError && "hover:opacity-80 transition-opacity"
          )}
          onLoad={handleLoad}
          onError={handleError}
          loading="lazy"
          decoding="async"
          />
        )}
      </div>
      
      {/* Lightbox modal */}
      {enableLightbox && (
        <ImageLightbox
          isOpen={lightboxOpen}
          imageUrl={lightboxOpen && !hasError ? imageSource : null}
          onClose={() => setLightboxOpen(false)}
          alt={alt}
        />
      )}
    </>
  )
})

/**
 * Grid of lazy loading images with pagination support
 */
interface LazyImageGridProps {
  images: string[]
  onImageClick?: (image: string) => void
  className?: string
  imageClassName?: string
  maxVisible?: number
  enableLightbox?: boolean
}

export const LazyImageGrid = memo(function LazyImageGrid({
  images,
  onImageClick,
  className,
  imageClassName,
  maxVisible = 4,
  enableLightbox = true,
}: LazyImageGridProps) {
  const [showAll, setShowAll] = useState(false)
  
  const visibleImages = showAll ? images : images.slice(0, maxVisible)
  const hiddenCount = images.length - maxVisible

  return (
    <div className={cn("space-y-2", className)}>
      <div className="grid grid-cols-2 gap-2">
        {visibleImages.map((img, idx) => (
          <LazyImage
            key={idx}
            src={img}
            alt={`صورة ${idx + 1}`}
            className={cn(
              "h-32 rounded-lg cursor-pointer hover:opacity-80 transition-opacity",
              imageClassName
            )}
            onClick={() => onImageClick?.(img)}
            enableLightbox={enableLightbox}
          />
        ))}
      </div>
      
      {hiddenCount > 0 && !showAll && (
        <button
          onClick={() => setShowAll(true)}
          className="w-full py-2 text-sm text-primary hover:underline"
        >
          عرض {hiddenCount} صورة إضافية
        </button>
      )}
      
      {showAll && images.length > maxVisible && (
        <button
          onClick={() => setShowAll(false)}
          className="w-full py-2 text-sm text-muted-foreground hover:underline"
        >
          إخفاء الصور الإضافية
        </button>
      )}
    </div>
  )
})
