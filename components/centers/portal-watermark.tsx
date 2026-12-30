const LIGHT_PATTERN_ID = "portal-foramen-watermark-light"
const DARK_PATTERN_ID = "portal-foramen-watermark-dark"

function WatermarkLayer({
  patternId,
  logoHref,
  opacity,
  className,
}: {
  patternId: string
  logoHref: string
  opacity: number
  className?: string
}) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className={className}
      width="100%"
      height="100%"
    >
      <defs>
        <pattern
          id={patternId}
          width="368"
          height="208"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-12)"
        >
          <image
            href={logoHref}
            x="38"
            y="40"
            width="292"
            height="128"
            preserveAspectRatio="xMidYMid meet"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} opacity={opacity} />
    </svg>
  )
}

/**
 * Tiled Foramen logo veil laid over the whole portal (above the content visually).
 * It never intercepts input and stays decorative for assistive tech.
 */
export function PortalWatermark() {
  const layerClassName = "pointer-events-none fixed inset-0 z-[55] h-full w-full select-none"
  return (
    <>
      <WatermarkLayer
        patternId={LIGHT_PATTERN_ID}
        logoHref="/brand/foramen-logo.png"
        opacity={0.034}
        className={`${layerClassName} dark:hidden`}
      />
      <WatermarkLayer
        patternId={DARK_PATTERN_ID}
        logoHref="/brand/foramen-logo-dark.png"
        opacity={0.045}
        className={`${layerClassName} hidden dark:block`}
      />
    </>
  )
}
