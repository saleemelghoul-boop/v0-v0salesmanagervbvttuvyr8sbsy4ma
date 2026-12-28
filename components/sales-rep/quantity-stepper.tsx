"use client"

import { useEffect, useRef, useState } from "react"
import { Minus, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

const MAX_QUANTITY = 9999

function sanitizeDigits(raw: string) {
  return raw
    .replace(/[^\d]/g, "")
    .replace(/^0+(?=\d)/, "")
    .slice(0, 4)
}

interface QuantityInputProps {
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  ariaLabel: string
  className?: string
}

/**
 * Numeric quantity field that lets the rep type a number immediately.
 * Values are committed while typing when valid, and normalized on blur.
 */
export function QuantityInput({
  value,
  onChange,
  min = 1,
  max = MAX_QUANTITY,
  ariaLabel,
  className,
}: QuantityInputProps) {
  const [text, setText] = useState(() => String(value))
  const focusedRef = useRef(false)

  useEffect(() => {
    if (!focusedRef.current) setText(String(value))
  }, [value])

  const commit = (raw: string) => {
    const digits = sanitizeDigits(raw)
    if (digits === "") {
      if (min === 0) {
        setText("0")
        if (value !== 0) onChange(0)
      } else {
        setText(String(value))
      }
      return
    }
    const parsed = Math.min(max, Math.max(min, Number(digits)))
    setText(String(parsed))
    if (parsed !== value) onChange(parsed)
  }

  return (
    <Input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="off"
      aria-label={ariaLabel}
      value={text}
      onFocus={(event) => {
        focusedRef.current = true
        event.currentTarget.select()
      }}
      onChange={(event) => {
        const digits = sanitizeDigits(event.target.value)
        setText(digits)
        if (digits === "") {
          if (min === 0) onChange(0)
          return
        }
        const parsed = Math.min(max, Number(digits))
        if (parsed >= min) onChange(parsed)
      }}
      onBlur={(event) => {
        focusedRef.current = false
        commit(event.currentTarget.value)
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault()
          event.currentTarget.blur()
        }
      }}
      className={cn("numeric h-8 w-12 px-1 text-center text-sm font-extrabold", className)}
    />
  )
}

interface QuantityStepperProps {
  value: number
  onChange: (value: number) => void
  decreaseLabel: string
  increaseLabel: string
  inputLabel: string
  min?: number
  compact?: boolean
  variant?: "outline" | "ghost"
  className?: string
}

export function QuantityStepper({
  value,
  onChange,
  decreaseLabel,
  increaseLabel,
  inputLabel,
  min = 1,
  compact = false,
  variant = "outline",
  className,
}: QuantityStepperProps) {
  const buttonClassName = compact ? "h-7 w-7" : "h-8 w-8"
  const iconClassName = compact ? "h-3.5 w-3.5" : "h-4 w-4"

  return (
    <div className={cn("flex items-center gap-1", compact && "gap-0.5", className)}>
      <Button
        type="button"
        size="icon"
        variant={variant}
        className={buttonClassName}
        onClick={() => onChange(value - 1)}
        aria-label={decreaseLabel}
      >
        <Minus className={iconClassName} strokeWidth={2.75} aria-hidden="true" />
      </Button>
      <QuantityInput
        value={value}
        onChange={onChange}
        min={min}
        ariaLabel={inputLabel}
        className={compact ? "h-7 w-10 px-0.5 text-sm" : "h-8 w-12"}
      />
      <Button
        type="button"
        size="icon"
        variant={variant}
        className={buttonClassName}
        onClick={() => onChange(value + 1)}
        aria-label={increaseLabel}
      >
        <Plus className={iconClassName} strokeWidth={2.75} aria-hidden="true" />
      </Button>
    </div>
  )
}
