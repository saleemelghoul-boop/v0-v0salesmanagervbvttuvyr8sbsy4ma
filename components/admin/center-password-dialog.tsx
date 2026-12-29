"use client"

import type React from "react"
import { useEffect, useMemo, useState } from "react"
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MessageCircle,
  MessageSquare,
  RefreshCw,
} from "lucide-react"
import { db, type User as CenterAccount } from "@/lib/database"
import { generatePassword } from "@/lib/password"
import { normalizePhone } from "@/lib/phone"
import { useLanguage } from "@/lib/language-context"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"

interface CenterPasswordDialogProps {
  center: CenterAccount | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

type CopyTarget = "password" | "message" | null

// Local numbers are stored in national format (09…), while wa.me expects the international prefix.
function toWhatsAppNumber(raw?: string | null): string {
  const digits = normalizePhone(raw || "")
  if (digits.startsWith("00")) return digits.slice(2)
  if (digits.startsWith("0")) return `218${digits.slice(1)}`
  return digits
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fall back to the legacy copy path below.
  }

  try {
    const textarea = document.createElement("textarea")
    textarea.value = text
    textarea.setAttribute("readonly", "")
    textarea.style.position = "fixed"
    textarea.style.opacity = "0"
    document.body.appendChild(textarea)
    textarea.select()
    const copied = document.execCommand("copy")
    document.body.removeChild(textarea)
    return copied
  } catch {
    return false
  }
}

export function CenterPasswordDialog({ center, open, onOpenChange }: CenterPasswordDialogProps) {
  const { t, language } = useLanguage()
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(true)
  const [resetting, setResetting] = useState(false)
  const [resetDone, setResetDone] = useState(false)
  const [error, setError] = useState("")
  const [copied, setCopied] = useState<CopyTarget>(null)

  useEffect(() => {
    if (!open || !center) return
    setPassword(generatePassword())
    setShowPassword(true)
    setResetting(false)
    setResetDone(false)
    setError("")
    setCopied(null)
  }, [open, center])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(null), 2000)
    return () => window.clearTimeout(timer)
  }, [copied])

  const phoneRaw = center?.phone || center?.username || ""
  const phoneDigits = normalizePhone(phoneRaw)

  const message = useMemo(() => {
    if (!center) return ""
    const loginNumber = phoneRaw || t("center.notProvided")
    if (language === "ar") {
      return [
        `مرحباً ${center.full_name}،`,
        "تمت إعادة تعيين كلمة المرور الخاصة بحسابكم في نظام Foramen.",
        `كلمة المرور الجديدة: ${password}`,
        `رقم الدخول: ${loginNumber}`,
        "يرجى حفظ كلمة المرور وعدم مشاركتها مع أي شخص.",
        "- إدارة Foramen",
      ].join("\n")
    }
    return [
      `Hello ${center.full_name},`,
      "Your password for the Foramen system has been reset.",
      `New password: ${password}`,
      `Login number: ${loginNumber}`,
      "Please keep the password safe and do not share it with anyone.",
      "- Foramen Administration",
    ].join("\n")
  }, [center, language, password, phoneRaw, t])

  const handleOpenChange = (nextOpen: boolean) => {
    if (resetting) return
    onOpenChange(nextOpen)
  }

  const handleReset = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!center) return

    const nextPassword = password.trim()
    setError("")
    if (nextPassword.length < 6) {
      setError(t("center.passwordTooShort"))
      return
    }

    setResetting(true)
    try {
      await db.resetDentalCenterPassword(center.id, nextPassword)
      setPassword(nextPassword)
      setResetDone(true)
      setShowPassword(true)
      toast.success(t("center.resetSuccess"))
    } catch (resetError) {
      setError(
        resetError instanceof Error && resetError.message ? resetError.message : t("center.resetError"),
      )
    } finally {
      setResetting(false)
    }
  }

  const handleCopy = async (target: Exclude<CopyTarget, null>) => {
    const text = target === "password" ? password : message
    const success = await copyToClipboard(text)
    if (success) {
      setCopied(target)
      toast.success(t("center.copied"))
    } else {
      toast.error(t("center.copyFailed"))
    }
  }

  const smsHref = `sms:${phoneDigits}?body=${encodeURIComponent(message)}`
  const whatsappHref = `https://wa.me/${toWhatsAppNumber(phoneRaw)}?text=${encodeURIComponent(message)}`

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader className="space-y-3">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
            <KeyRound className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="space-y-1.5">
            <DialogTitle className="text-center text-lg font-extrabold">
              {resetDone ? t("center.resetDoneTitle") : t("center.resetTitle")}
            </DialogTitle>
            <DialogDescription className="text-center">
              {resetDone ? t("center.resetDoneDescription") : t("center.resetDescription")}
            </DialogDescription>
          </div>
        </DialogHeader>

        {!resetDone ? (
          <form onSubmit={handleReset} className="space-y-4" noValidate>
            {center && (
              <div className="rounded-xl bg-secondary/40 p-3 text-sm">
                <p className="font-bold text-foreground" dir="auto">
                  {center.full_name}
                </p>
                <p className="numeric mt-0.5 text-xs font-semibold text-muted-foreground" dir="ltr">
                  {phoneRaw || t("center.notProvided")}
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="center-new-password">{t("center.newPassword")}</Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    id="center-new-password"
                    type={showPassword ? "text" : "password"}
                    dir="ltr"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="new-password"
                    minLength={6}
                    required
                    disabled={resetting}
                    className="numeric pe-10 font-mono tracking-wide"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="absolute end-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={showPassword ? t("center.hidePassword") : t("center.showPassword")}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setPassword(generatePassword())
                    setShowPassword(true)
                  }}
                  disabled={resetting}
                  aria-label={t("center.generatePassword")}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{t("center.generatePassword")}</span>
                </Button>
              </div>
            </div>

            <p className="rounded-xl border border-accent/30 bg-accent-soft px-3 py-2.5 text-xs font-semibold leading-relaxed text-foreground">
              {t("center.resetWarning")}
            </p>

            {error && (
              <div
                role="alert"
                aria-live="assertive"
                className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm font-semibold text-destructive"
              >
                {error}
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={resetting}>
                {t("button.cancel")}
              </Button>
              <Button type="submit" disabled={resetting}>
                {resetting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {resetting ? t("center.resetting") : t("center.resetAction")}
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-primary/25 bg-primary/10 px-3 py-2.5 text-sm font-semibold text-foreground">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={2.25} aria-hidden="true" />
              <span className="min-w-0 flex-1 leading-relaxed">{t("center.resetSuccess")}</span>
            </div>

            <div className="space-y-2">
              <Label htmlFor="center-ready-password">{t("center.newPassword")}</Label>
              <div className="flex items-stretch gap-2">
                <div className="relative flex-1">
                  <Input
                    id="center-ready-password"
                    readOnly
                    value={password}
                    dir="ltr"
                    className="numeric bg-secondary/40 font-mono text-base font-bold tracking-wider"
                    onFocus={(event) => event.target.select()}
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleCopy("password")}
                  aria-label={t("center.copyPassword")}
                >
                  {copied === "password" ? (
                    <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">
                    {copied === "password" ? t("center.copied") : t("center.copyPassword")}
                  </span>
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label>{t("center.messagePreview")}</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => handleCopy("message")}
                  aria-label={t("center.copyMessage")}
                >
                  {copied === "message" ? (
                    <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                  {copied === "message" ? t("center.copied") : t("center.copyMessage")}
                </Button>
              </div>
              <p className="whitespace-pre-line rounded-xl bg-secondary/40 p-3 text-sm font-medium leading-relaxed text-foreground">
                {message}
              </p>
            </div>

            <div className="space-y-2">
              <Label>{t("center.sendToCenter")}</Label>
              {phoneDigits ? (
                <>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Button asChild variant="outline" className="h-auto min-h-10 whitespace-normal py-2.5">
                      <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
                        <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {t("center.sendWhatsApp")}
                      </a>
                    </Button>
                    <Button asChild variant="outline" className="h-auto min-h-10 whitespace-normal py-2.5">
                      <a href={smsHref}>
                        <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {t("center.sendSms")}
                      </a>
                    </Button>
                  </div>
                  <p className="text-xs font-medium leading-relaxed text-muted-foreground">{t("center.sendHint")}</p>
                </>
              ) : (
                <p className="rounded-xl bg-secondary/40 px-3 py-2.5 text-xs font-semibold text-muted-foreground">
                  {t("center.noPhoneForSend")}
                </p>
              )}
            </div>

            <Button type="button" onClick={() => onOpenChange(false)} disabled={resetting} className="w-full">
              {t("center.done")}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
