"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { X, ZoomIn, ZoomOut, RotateCw, Maximize2, Minimize2 } from "lucide-react"
import { cn } from "@/lib/utils"

interface ImageLightboxProps {
  isOpen: boolean
  imageUrl: string | null
  onClose: () => void
  alt?: string
}

/**
 * Full-screen image lightbox with zoom, pan, and rotation capabilities
 * Optimized for mobile and desktop viewing
 */
export function ImageLightbox({ isOpen, imageUrl, onClose, alt = "صورة" }: ImageLightboxProps) {
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [panX, setPanX] = useState(0)
  const [panY, setPanY] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [isFullscreen, setIsFullscreen] = useState(false)
  const imageRef = useRef<HTMLImageElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Reset state when lightbox opens or image changes
  useEffect(() => {
    if (isOpen && imageUrl) {
      setZoom(1)
      setRotation(0)
      setPanX(0)
      setPanY(0)
      setIsFullscreen(false)
    }
  }, [isOpen, imageUrl])

  // Close on escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isFullscreen) {
          setIsFullscreen(false)
        } else {
          onClose()
        }
      }
      // Zoom with + and - keys
      if (e.key === "+") {
        handleZoomIn()
      }
      if (e.key === "-") {
        handleZoomOut()
      }
      // F for fullscreen toggle
      if (e.key === "f" || e.key === "F") {
        setIsFullscreen(!isFullscreen)
      }
    }

    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown)
      document.body.style.overflow = "hidden"
    }

    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      document.body.style.overflow = ""
    }
  }, [isOpen, onClose, isFullscreen])

  const handleZoomIn = useCallback(() => {
    const newZoom = Math.min(zoom + 0.2, 4)
    setZoom(newZoom)
    // Adjust pan to keep image centered when zooming
    if (zoom === 1) {
      setPanX(0)
      setPanY(0)
    }
  }, [zoom])

  const handleZoomOut = useCallback(() => {
    const newZoom = Math.max(zoom - 0.2, 1)
    setZoom(newZoom)
    // Reset pan when returning to normal zoom
    if (newZoom === 1) {
      setPanX(0)
      setPanY(0)
    }
  }, [zoom])

  const handleResetZoom = useCallback(() => {
    setZoom(1)
    setPanX(0)
    setPanY(0)
    setRotation(0)
  }, [])

  const handleRotate = useCallback(() => {
    setRotation((prev) => (prev + 90) % 360)
  }, [])

  // Mouse wheel zoom
  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault()
      if (e.deltaY < 0) {
        handleZoomIn()
      } else {
        handleZoomOut()
      }
    },
    [handleZoomIn, handleZoomOut]
  )

  // Touch pinch zoom
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const touch1 = e.touches[0]
      const touch2 = e.touches[1]
      const distance = Math.hypot(
        touch2.clientX - touch1.clientX,
        touch2.clientY - touch1.clientY
      )
      setDragStart({ x: distance, y: 0 })
    } else if (e.touches.length === 1) {
      setDragStart({ x: e.touches[0].clientX, y: e.touches[0].clientY })
      setIsDragging(true)
    }
  }, [])

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (e.touches.length === 2) {
        const touch1 = e.touches[0]
        const touch2 = e.touches[1]
        const distance = Math.hypot(
          touch2.clientX - touch1.clientX,
          touch2.clientY - touch1.clientY
        )

        if (dragStart.x > 0) {
          const scaleFactor = distance / dragStart.x
          setZoom((prev) => Math.min(Math.max(prev * scaleFactor, 1), 4))
          setDragStart({ x: distance, y: 0 })
        }
      } else if (e.touches.length === 1 && isDragging && zoom > 1) {
        e.preventDefault()
        const deltaX = e.touches[0].clientX - dragStart.x
        const deltaY = e.touches[0].clientY - dragStart.y
        setPanX((prev) => prev + deltaX)
        setPanY((prev) => prev + deltaY)
        setDragStart({ x: e.touches[0].clientX, y: e.touches[0].clientY })
      }
    },
    [isDragging, zoom, dragStart]
  )

  const handleTouchEnd = useCallback(() => {
    setIsDragging(false)
  }, [])

  // Mouse drag for panning
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (zoom > 1) {
      setIsDragging(true)
      setDragStart({ x: e.clientX, y: e.clientY })
    }
  }, [zoom])

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (isDragging && zoom > 1) {
        const deltaX = e.clientX - dragStart.x
        const deltaY = e.clientY - dragStart.y
        setPanX((prev) => prev + deltaX)
        setPanY((prev) => prev + deltaY)
        setDragStart({ x: e.clientX, y: e.clientY })
      }
    },
    [isDragging, zoom, dragStart]
  )

  const handleMouseUp = useCallback(() => {
    setIsDragging(false)
  }, [])

  if (!isOpen || !imageUrl) return null

  // Fullscreen-only mode
  if (isFullscreen) {
    return (
      <div
        className="fixed inset-0 top-0 left-0 right-0 bottom-0 z-50 bg-black w-screen h-screen flex items-center justify-center"
        onClick={() => setIsFullscreen(false)}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {/* Only the image, no UI */}
        <div
          ref={containerRef}
          className="flex-1 flex items-center justify-center overflow-hidden relative cursor-move select-none w-full h-full"
          onClick={(e) => e.stopPropagation()}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <img
            ref={imageRef}
            src={imageUrl}
            alt={alt}
            className="object-contain cursor-move"
            style={{
              transform: `translate(calc(-50% + ${panX}px), calc(-50% + ${panY}px)) scale(${zoom}) rotate(${rotation}deg)`,
              touchAction: "none",
              position: "absolute",
              top: "50%",
              left: "50%",
              maxHeight: "100%",
              maxWidth: "100%",
            }}
            crossOrigin="anonymous"
          />
        </div>

        {/* Subtle close button on corner */}
        <button
          onClick={() => setIsFullscreen(false)}
          className="fixed top-4 right-4 p-3 hover:bg-white/20 rounded-lg transition-colors z-10"
          aria-label="إغلاق"
        >
          <X className="h-8 w-8 text-white" />
        </button>
      </div>
    )
  }

  // Normal lightbox mode with controls
  return (
    <div
      className="fixed inset-0 top-0 left-0 right-0 bottom-0 z-50 bg-black/95 flex flex-col w-screen h-screen"
      onClick={onClose}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* Header with close button */}
      <div className="flex items-center justify-between p-4 bg-black/50 backdrop-blur-sm border-b border-white/10">
        <h3 className="text-white text-sm font-medium">{alt}</h3>
        <button
          onClick={onClose}
          className="p-2 hover:bg-white/10 rounded-lg transition-colors"
          aria-label="إغلاق"
        >
          <X className="h-6 w-6 text-white" />
        </button>
      </div>

      {/* Image container */}
      <div
        ref={containerRef}
        className="flex-1 flex items-center justify-center overflow-hidden relative cursor-move select-none w-full h-full"
        onClick={(e) => e.stopPropagation()}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <img
          ref={imageRef}
          src={imageUrl}
          alt={alt}
          className={cn(
            "object-contain transition-transform duration-150",
            isDragging && "cursor-grabbing"
          )}
          style={{
            transform: `translate(calc(-50% + ${panX}px), calc(-50% + ${panY}px)) scale(${zoom}) rotate(${rotation}deg)`,
            touchAction: "none",
            position: "absolute",
            top: "50%",
            left: "50%",
            maxHeight: "90vh",
            maxWidth: "90vw",
          }}
          crossOrigin="anonymous"
        />
      </div>

      {/* Controls footer */}
      <div className="flex items-center justify-center gap-3 p-4 bg-black/50 backdrop-blur-sm border-t border-white/10 flex-wrap">
        {/* Zoom controls */}
        <div className="flex items-center gap-2 bg-white/10 rounded-lg p-2">
          <button
            onClick={handleZoomOut}
            disabled={zoom === 1}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="تصغير"
            title="تصغير (-))"
          >
            <ZoomOut className="h-5 w-5 text-white" />
          </button>
          <span className="text-white text-sm font-medium min-w-[50px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={handleZoomIn}
            disabled={zoom >= 4}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="تكبير"
            title="تكبير (+)"
          >
            <ZoomIn className="h-5 w-5 text-white" />
          </button>
        </div>

        {/* Rotate button */}
        <button
          onClick={handleRotate}
          className="p-2 hover:bg-white/20 rounded-lg transition-colors"
          aria-label="تدوير"
          title="تدوير (90°)"
        >
          <RotateCw className="h-5 w-5 text-white" />
        </button>

        {/* Fullscreen toggle */}
        <button
          onClick={() => setIsFullscreen(true)}
          className="p-2 hover:bg-white/20 rounded-lg transition-colors"
          aria-label="شاشة كاملة"
          title="شاشة كاملة (F)"
        >
          <Maximize2 className="h-5 w-5 text-white" />
        </button>

        {/* Reset button */}
        {(zoom !== 1 || rotation !== 0 || panX !== 0 || panY !== 0) && (
          <button
            onClick={handleResetZoom}
            className="px-3 py-2 text-sm text-white hover:bg-white/20 rounded-lg transition-colors"
          >
            إعادة تعيين
          </button>
        )}

        {/* Info */}
        <div className="text-white/60 text-xs ml-auto">
          {zoom > 1 && <span>اسحب للتحرك • </span>}
          <span>استخدم عجلة الماوس أو الإصبعين للتكبير</span>
        </div>
      </div>
    </div>
  )
}
