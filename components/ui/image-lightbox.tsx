"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { createPortal } from "react-dom"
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
  const [isMobile, setIsMobile] = useState(false)
  const [mounted, setMounted] = useState(false)
  const imageRef = useRef<HTMLImageElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Detect mobile device
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768)
    }
    checkMobile()
    window.addEventListener("resize", checkMobile)
    return () => window.removeEventListener("resize", checkMobile)
  }, [])

  // Reset state when lightbox opens or image changes
  useEffect(() => {
    if (isOpen && imageUrl) {
      setZoom(1)
      setRotation(0)
      setPanX(0)
      setPanY(0)
    }
  }, [isOpen, imageUrl])

  // Close on escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation()
        e.stopPropagation()
        e.preventDefault()
        onClose()
        return
      }
      // Zoom with + and - keys on desktop
      if (!isMobile) {
        if (e.key === "+") {
          e.preventDefault()
          setZoom((prev) => Math.min(prev + 0.2, 4))
        }
        if (e.key === "-") {
          e.preventDefault()
          setZoom((prev) => Math.max(prev - 0.2, 1))
        }
      }
    }

    if (!isOpen) return

    // Use capture phase (true) to intercept events before Dialog sees them
    window.addEventListener("keydown", handleKeyDown, true)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    return () => {
      window.removeEventListener("keydown", handleKeyDown, true)
      // Keep any lock owned by an overlay underneath (e.g. a dialog) instead of clearing it.
      document.body.style.overflow = previousOverflow
    }
  }, [isOpen])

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

  if (!isOpen || !imageUrl || !mounted) return null

  // Mobile: fullscreen image only - no UI elements
  if (isMobile) {
    return createPortal(
      <div
        className="fixed inset-0 top-0 left-0 right-0 bottom-0 z-[9999] bg-black w-screen h-screen flex items-center justify-center pointer-events-auto"
        data-image-lightbox="true"
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation()
          if (e.target === e.currentTarget) {
            onClose()
          }
        }}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        style={{ pointerEvents: "auto" }}
      >
        <div
          ref={containerRef}
          className="flex-1 flex items-center justify-center overflow-hidden relative cursor-move select-none w-full h-full"
          style={{
            width: "100vw",
            height: "100vh",
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "auto",
          }}
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => {
            e.stopPropagation()
            handleMouseDown(e)
          }}
          onClick={(e) => {
            e.stopPropagation()
            if (e.target === e.currentTarget) {
              onClose()
            }
          }}
          onWheel={handleWheel}
          onMouseMove={handleMouseMove}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <img
            ref={imageRef}
            src={imageUrl}
            alt={alt}
            className="cursor-move"
            style={{
              transform: `translate(calc(-50% + ${panX}px), calc(-50% + ${panY}px)) scale(${zoom}) rotate(${rotation}deg)`,
              touchAction: "none",
              position: "absolute",
              top: "50%",
              left: "50%",
              objectFit: "contain !important" as any,
              width: "100%",
              height: "100%",
              maxHeight: "100%",
              maxWidth: "100%",
            }}
            crossOrigin="anonymous"
          />
        </div>

        {/* Close button - subtle on mobile */}
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            onClose()
          }}
          className="fixed top-4 left-4 p-2 z-[10001] active:scale-90 transition-transform pointer-events-auto"
          aria-label="إغلاق"
          style={{ pointerEvents: "auto" }}
        >
          <X className="h-6 w-6 text-white drop-shadow-lg" />
        </button>

        {/* Mobile controls - bottom center */}
        <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 flex items-center gap-2 bg-black/50 rounded-lg p-2 z-[10001] backdrop-blur-sm pointer-events-auto" style={{ pointerEvents: "auto" }}>
          <button
            onClick={handleZoomOut}
            className="p-2 hover:bg-white/20 rounded transition-colors pointer-events-auto"
            aria-label="تصغير"
            title="تصغير"
          >
            <ZoomOut className="h-4 w-4 text-white" />
          </button>
          <span className="text-white text-xs font-medium min-w-10 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={handleZoomIn}
            className="p-2 hover:bg-white/20 rounded transition-colors pointer-events-auto"
            aria-label="تكبير"
            title="تكبير"
          >
            <ZoomIn className="h-4 w-4 text-white" />
          </button>
          
          {/* Separator */}
          <div className="w-px h-6 bg-white/20 mx-1" />
          
          {/* Rotate button */}
          <button
            onClick={handleRotate}
            className="p-2 hover:bg-white/20 rounded transition-colors pointer-events-auto"
            aria-label="تدوير"
            title="تدوير"
          >
            <RotateCw className="h-4 w-4 text-white" />
          </button>
          
          {/* Reset button */}
          <button
            onClick={handleResetZoom}
            className="p-2 hover:bg-white/20 rounded transition-colors pointer-events-auto"
            aria-label="إعادة تعيين"
            title="إعادة"
          >
            <RotateCw className="h-4 w-4 text-white opacity-50" />
          </button>
        </div>
      </div>,
      document.body
    )
  }

  // Desktop: fullscreen image only - same as mobile
  return createPortal(
    <div
      className="fixed inset-0 top-0 left-0 right-0 bottom-0 z-[9999] bg-black w-screen h-screen flex items-center justify-center pointer-events-auto"
      data-image-lightbox="true"
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        if (e.target === e.currentTarget) {
          onClose()
        }
      }}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      style={{ pointerEvents: "auto" }}
    >
      <div
        ref={containerRef}
        className="flex-1 flex items-center justify-center overflow-hidden relative cursor-move select-none w-full h-full"
        style={{
          width: "100vw",
          height: "100vh",
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          pointerEvents: "auto",
        }}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => {
          e.stopPropagation()
          handleMouseDown(e)
        }}
        onClick={(e) => {
          e.stopPropagation()
          if (e.target === e.currentTarget) {
            onClose()
          }
        }}
        onWheel={handleWheel}
        onMouseMove={handleMouseMove}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <img
          ref={imageRef}
          src={imageUrl}
          alt={alt}
          className="cursor-move"
          style={{
            transform: `translate(calc(-50% + ${panX}px), calc(-50% + ${panY}px)) scale(${zoom}) rotate(${rotation}deg)`,
            touchAction: "none",
            position: "absolute",
            top: "50%",
            left: "50%",
            objectFit: "contain !important" as any,
            width: "100%",
            height: "100%",
            maxHeight: "100%",
            maxWidth: "100%",
          }}
          crossOrigin="anonymous"
        />
      </div>

      {/* Close button - top left corner */}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation()
          onClose()
        }}
        className="fixed top-4 left-4 p-2 z-[10001] active:scale-90 transition-transform pointer-events-auto"
        aria-label="إغلاق"
        style={{ pointerEvents: "auto" }}
      >
        <X className="h-6 w-6 text-white drop-shadow-lg" />
      </button>

      {/* Zoom controls - bottom center (subtle on image) */}
      <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 flex items-center gap-2 bg-black/50 rounded-lg p-2 z-[10001] backdrop-blur-sm pointer-events-auto" style={{ pointerEvents: "auto" }}>
        <button
          onClick={handleZoomOut}
          className="p-2 hover:bg-white/20 rounded transition-colors pointer-events-auto"
          aria-label="تصغير"
          title="تصغير (-)"
        >
          <ZoomOut className="h-4 w-4 text-white" />
        </button>
        <span className="text-white text-xs font-medium min-w-10 text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          onClick={handleZoomIn}
          className="p-2 hover:bg-white/20 rounded transition-colors pointer-events-auto"
          aria-label="تكبير"
          title="تكبير (+)"
        >
          <ZoomIn className="h-4 w-4 text-white" />
        </button>
        
        {/* Separator */}
        <div className="w-px h-6 bg-white/20 mx-1" />
        
        {/* Rotate button */}
        <button
          onClick={handleRotate}
          className="p-2 hover:bg-white/20 rounded transition-colors pointer-events-auto"
          aria-label="تدوير"
          title="تدوير (90°)"
        >
          <RotateCw className="h-4 w-4 text-white" />
        </button>
        
        {/* Reset button */}
        <button
          onClick={handleResetZoom}
          className="p-2 hover:bg-white/20 rounded transition-colors pointer-events-auto"
          aria-label="إعادة تعيين"
          title="إعادة تعيين"
        >
          <RotateCw className="h-4 w-4 text-white opacity-50" />
        </button>
      </div>
    </div>,
    document.body
  )
}
