"use client"

import type React from "react"
import { useEffect, useMemo, useState } from "react"
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Loader2,
  MessageCircle,
  MessageSquare,
  RefreshCw,
} from "lucide-react"
import { db, type User as RepAccount } from "@/lib/database"
import { copyToClipboard } from "@/lib/clipboard"
import { generatePassword } from "@/lib/password"
import { normalizePhone, toWhatsAppNumber } from "@/lib/phone"
import { useLanguage } from "@/lib/language-context"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"

interface RepPasswordDialogProps {
  rep: RepAccount | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

type CopyTarget = "password" | "message" | "link" | null

export function RepPasswordDialog({ rep, open, onOpenChange }: RepPasswordDialogProps) {
  const { t, language } = useLanguage()
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(true)
  const [resetting, setResetting] = useState(false)
  const [resetDone, setResetDone] = useState(false)
  const [error, setError] = useState("")
  const [copied, setCopied] = useState<CopyTarget>(null)

  useEffect(() => {
    if (!open || !rep) return
    setPassword(generatePassword())
    setShowPassword(true)
    setResetting(false)
    setResetDone(false)
    setError("")
    setCopied(null)
  }, [open, rep])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(null), 2000)
    return () => window.clearTimeout(timer)
  }, [copied])

  const displayName = rep?.full_name || rep?.username || ""
  const phoneRaw = (rep?.phone || "").trim()
  const phoneDigits = normalizePhone(phoneRaw)
  const whatsappNumber = toWhatsAppNumber(phoneRaw)

  const message = useMemo(() => {
    if (!rep) return ""
    const lines =
      language === "ar"
        ? [
            `مرحباً ${displayName}،`,
            "تمت إعادة تعيين كلمة المرور الخاصة بحسابك في نظام Foramen.",
            `اسم الدخول: ${rep.username}`,
            phoneRaw ? `رقم الهاتف: ${phoneRaw}` : "",
            `كلمة المرور الجديدة: ${password}`,
            "يرجى حفظ كلمة المرور وعدم مشاركتها مع أي شخص.",
            "- إدارة Foramen",
          ]
        : [
            `Hello ${displayName},`,
            "Your password for the Foramen system has been reset.",
            `Username: ${rep.username}`,
            phoneRaw ? `Phone number: ${phoneRaw}` : "",
            `New password: ${password}`,
            "Please keep the password safe and do not share it with anyone.",
            "- Foramen Administration",
          ]
    return lines.filter(Boolean).join("\n")
  }, [displayName, language, password, phoneRaw, rep])

  const handleOpenChange = (nextOpen: boolean) => {
    if (resetting) return
    onOpenChange(nextOpen)
  }

  const handleReset = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!rep) return

    const nextPassword = password.trim()
    setError("")
    if (nextPassword.length < 6) {
      setError(t("rep.passwordTooShort"))
      return
    }

    setResetting(true)
    try {
      await db.resetSalesRepPassword(rep.id, nextPassword)
      setPassword(nextPassword)
      setResetDone(true)
      setShowPassword(true)
      toast.success(t("rep.resetSuccess"))
    } catch (resetError) {
      setError(
        resetError instanceof Error && resetError.message ? resetError.message : t("rep.resetError"),
      )
    } finally {
      setResetting(false)
    }
  }

  const handleCopy = async (target: Exclude<CopyTarget, null>, text: string) => {
    const success = await copyToClipboard(text)
    if (success) {
      setCopied(target)
      toast.success(t("rep.copied"))
    } else {
      toast.error(t("rep.copyFailed"))
    }
  }

  const smsHref = phoneDigits
    ? `sms:${phoneDigits}?body=${encodeURIComponent(message)}`
    : ""
  // Without a saved number wa.me opens the contact picker with the ready message.
  const whatsappHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader className="space-y-3">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
            <KeyRound className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="space-y-1.5">
            <DialogTitle className="text-center text-lg font-extrabold">
              {resetDone ? t("rep.resetDoneTitle") : t("rep.resetTitle")}
            </DialogTitle>
            <DialogDescription className="text-center">
              {resetDone ? t("rep.resetDoneDescription") : t("rep.resetDescription")}
            </DialogDescription>
          </div>
        </DialogHeader>

        {!resetDone ? (
          <form onSubmit={handleReset} className="space-y-4" noValidate>
            {rep && (
              <div className="rounded-xl bg-secondary/40 p-3 text-sm">
                <p className="font-bold text-foreground" dir="auto">
                  {displayName}
                </p>
                <p className="numeric mt-0.5 text-xs font-semibold text-muted-foreground" dir="ltr">
                  {rep.username}
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="rep-new-password">{t("rep.newPassword")}</Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    id="rep-new-password"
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
                    aria-label={showPassword ? t("rep.hidePassword") : t("rep.showPassword")}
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
                  aria-label={t("rep.generatePassword")}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{t("rep.generatePassword")}</span>
                </Button>
              </div>
            </div>

            <p className="rounded-xl border border-accent/30 bg-accent-soft px-3 py-2.5 text-xs font-semibold leading-relaxed text-foreground">
              {t("rep.resetWarning")}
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
                {resetting ? t("rep.resetting") : t("rep.resetAction")}
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-primary/25 bg-primary/10 px-3 py-2.5 text-sm font-semibold text-foreground">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={2.25} aria-hidden="true" />
              <span className="min-w-0 flex-1 leading-relaxed">{t("rep.resetSuccess")}</span>
            </div>

            <div className="space-y-2">
              <Label htmlFor="rep-ready-password">{t("rep.newPassword")}</Label>
              <div className="flex items-stretch gap-2">
                <div className="relative flex-1">
                  <Input
                    id="rep-ready-password"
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
                  onClick={() => handleCopy("password", password)}
                  aria-label={t("rep.copyPassword")}
                >
                  {copied === "password" ? (
                    <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">
                    {copied === "password" ? t("rep.copied") : t("rep.copyPassword")}
                  </span>
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label>{t("rep.messagePreview")}</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => handleCopy("message", message)}
                  aria-label={t("rep.copyMessage")}
                >
                  {copied === "message" ? (
                    <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                  {copied === "message" ? t("rep.copied") : t("rep.copyMessage")}
                </Button>
              </div>
              <p className="whitespace-pre-line rounded-xl bg-secondary/40 p-3 text-sm font-medium leading-relaxed text-foreground">
                {message}
              </p>
            </div>

            <div className="space-y-2">
              <Label>{t("rep.sendToRep")}</Label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button asChild variant="outline" className="h-auto min-h-10 whitespace-normal py-2.5">
                  <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {t("rep.sendWhatsApp")}
                  </a>
                </Button>
                {phoneDigits ? (
                  <Button asChild variant="outline" className="h-auto min-h-10 whitespace-normal py-2.5">
                    <a href={smsHref}>
                      <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {t("rep.sendSms")}
                    </a>
                  </Button>
                ) : (
                  <Button type="button" variant="outline" disabled className="h-auto min-h-10 whitespace-normal py-2.5">
                    <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {t("rep.sendSms")}
                  </Button>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                className="h-auto min-h-10 w-full whitespace-normal py-2.5"
                onClick={() => handleCopy("link", whatsappHref)}
              >
                {copied === "link" ? (
                  <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                ) : (
                  <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                {copied === "link" ? t("rep.copied") : t("rep.copyReadyLink")}
              </Button>
              {phoneDigits ? (
                <p className="text-xs font-medium leading-relaxed text-muted-foreground">{t("rep.sendHint")}</p>
              ) : (
                <p className="rounded-xl bg-secondary/40 px-3 py-2.5 text-xs font-semibold text-muted-foreground">
                  {t("rep.noPhoneForSend")}
                </p>
              )}
            </div>

            <Button type="button" onClick={() => onOpenChange(false)} disabled={resetting} className="w-full">
              {t("rep.done")}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
