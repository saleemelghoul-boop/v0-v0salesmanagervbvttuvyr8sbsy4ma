import Image from "next/image"
import { cn } from "@/lib/utils"

const LOGO_WIDTH = 289
const LOGO_HEIGHT = 134

interface ForamenLogoProps {
  className?: string
  priority?: boolean
  /** Renders the light-ink wordmark for permanent navy surfaces regardless of theme. */
  onDark?: boolean
}

export function ForamenLogo({ className, priority = false, onDark = false }: ForamenLogoProps) {
  if (onDark) {
    return (
      <span className={cn("inline-flex shrink-0 items-center", className)}>
        <Image
          src="/brand/foramen-logo-dark.png"
          alt="Foramen — Oral Hygiene Since 1918"
          width={LOGO_WIDTH}
          height={LOGO_HEIGHT}
          priority={priority}
          className="h-full w-auto object-contain"
        />
      </span>
    )
  }

  return (
    <span className={cn("inline-flex shrink-0 items-center", className)}>
      <Image
        src="/brand/foramen-logo.png"
        alt="Foramen — Oral Hygiene Since 1918"
        width={LOGO_WIDTH}
        height={LOGO_HEIGHT}
        priority={priority}
        className="h-full w-auto object-contain dark:hidden"
      />
      <Image
        src="/brand/foramen-logo-dark.png"
        alt=""
        aria-hidden="true"
        width={LOGO_WIDTH}
        height={LOGO_HEIGHT}
        priority={priority}
        className="hidden h-full w-auto object-contain dark:block"
      />
    </span>
  )
}

interface ForamenMarkProps {
  className?: string
}

export function ForamenMark({ className }: ForamenMarkProps) {
  return (
    <Image
      src="/brand/foramen-mark.svg"
      alt=""
      aria-hidden="true"
      width={64}
      height={64}
      className={cn("shrink-0", className)}
    />
  )
}
