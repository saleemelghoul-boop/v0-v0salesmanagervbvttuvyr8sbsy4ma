"use client"

import type React from "react"
import { useEffect, useMemo, useState } from "react"
import { Check, Copy, KeyRound, Loader2, MessageCircle, RefreshCw } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { copyToClipboard } from "@/lib/clipboard"
import { normalizePhone, toWhatsAppNumber } from "@/lib/phone"
import { setPromoterAccessCode, type PromoterTarget } from "@/lib/promoter-visits"

function generateAccessCode(): string {
  const maxUnbiasedByte = 256 - (256 % 10)
  let code = ""

  while (code.length < 6) {
    const bytes = crypto.getRandomValues(new Uint8Array(6))
    for (const byte of bytes) {
      if (byte >= maxUnbiasedByte) continue
      code += String(byte % 10)
      if (code.length === 6) break
    }
  }

  return code
}

interface PromoterCodeDialogProps {
  promoter: PromoterTarget | null
  resetMode: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: () => void | Promise<unknown>
}

export function PromoterCodeDialog({ promoter, resetMode, open, onOpenChange, onSaved }: PromoterCodeDialogProps) {
  const [code, setCode] = useState("")
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState("")
  const [copied, setCopied] = useState<"code" | "message" | null>(null)

  useEffect(() => {
    if (!open) return
    setCode(generateAccessCode())
    setSaving(false)
    setSaved(false)
    setError("")
    setCopied(null)
  }, [open, promoter?.key])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(null), 2000)
    return () => window.clearTimeout(timer)
  }, [copied])

  const message = useMemo(() => {
    if (!promoter) return ""
    const link = typeof window !== "undefined" ? `${window.location.origin}/promoters` : "/promoters"
    return [
      `مرحباً ${promoter.name}،`,
      "تم تعيين رمز الدخول الخاص بك في صفحة مندوبي الدعاية:",
      `رمز الدخول: ${code}`,
      `رابط الصفحة: ${link}`,
      "يرجى حفظ الرمز وعدم مشاركته مع أي شخص.",
    ].join("\n")
  }, [code, promoter])

  const handleOpenChange = (nextOpen: boolean) => {
    if (saving) return
    onOpenChange(nextOpen)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!promoter) return

    const digits = normalizePhone(code)
    setError("")
    if (digits.length < 4) {
      setError("رمز الدخول يجب أن يتكون من 4 أرقام على الأقل.")
      return
    }

    setSaving(true)
    try {
      await setPromoterAccessCode({ name: promoter.name, phone: promoter.phone }, digits)
      setCode(digits)
      setSaved(true)
      toast.success(resetMode ? "تم إعادة ضبط رمز الدخول" : "تم تعيين رمز الدخول")
      await onSaved()
    } catch (saveError) {
      setError(
        saveError instanceof Error && saveError.message
          ? saveError.message
          : "تعذر حفظ رمز الدخول. حاول مرة أخرى.",
      )
    } finally {
      setSaving(false)
    }
  }

  const handleCopy = async (target: "code" | "message", text: string) => {
    const success = await copyToClipboard(text)
    if (success) {
      setCopied(target)
      toast.success("تم النسخ")
    } else {
      toast.error("تعذر النسخ")
    }
  }

  const whatsappNumber = promoter?.phone ? toWhatsAppNumber(promoter.phone) : ""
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
              {saved ? "رمز الدخول جاهز" : resetMode ? "إعادة ضبط رمز الدخول" : "تعيين رمز الدخول"}
            </DialogTitle>
            <DialogDescription className="text-center">
              {saved
                ? "شارك الرمز مع المندوب ليتمكن من الدخول إلى صفحة تسجيل الزيارات."
                : resetMode
                  ? "سيتم استبدال الرمز السابق فوراً، وسيُطلب الرمز الجديد عند الدخول القادم."
                  : "عند تعيين رمز، سيُطلب من المندوب إدخاله للدخول إلى صفحة تسجيل الزيارات."}
            </DialogDescription>
          </div>
        </DialogHeader>

        {!saved ? (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {promoter && (
              <div className="rounded-xl bg-secondary/40 p-3 text-sm">
                <p className="break-words font-bold text-foreground" dir="auto">
                  {promoter.name}
                </p>
                <p className="numeric mt-0.5 text-xs font-semibold text-muted-foreground" dir="ltr">
                  {promoter.phone}
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="promoter-access-code-input">رمز الدخول (4 أرقام على الأقل)</Label>
              <div className="flex gap-2">
                <Input
                  id="promoter-access-code-input"
                  value={code}
                  onChange={(event) => setCode(normalizePhone(event.target.value).slice(0, 10))}
                  inputMode="numeric"
                  autoComplete="off"
                  dir="ltr"
                  disabled={saving}
                  className="numeric h-11 flex-1 font-mono text-base font-bold tracking-widest"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCode(generateAccessCode())}
                  disabled={saving}
                  aria-label="توليد رمز جديد"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">رمز جديد</span>
                </Button>
              </div>
            </div>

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
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
                إلغاء
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {saving ? "جاري الحفظ..." : resetMode ? "حفظ الرمز الجديد" : "حفظ الرمز"}
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-primary/25 bg-primary/10 px-3 py-2.5 text-sm font-semibold text-foreground">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={2.25} aria-hidden="true" />
              <span className="min-w-0 flex-1 leading-relaxed">تم حفظ رمز الدخول بنجاح.</span>
            </div>

            <div className="space-y-2">
              <Label htmlFor="promoter-ready-code">رمز الدخول</Label>
              <div className="flex items-stretch gap-2">
                <Input
                  id="promoter-ready-code"
                  readOnly
                  value={code}
                  dir="ltr"
                  className="numeric flex-1 bg-secondary/40 font-mono text-base font-bold tracking-widest"
                  onFocus={(event) => event.target.select()}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleCopy("code", code)}
                  aria-label="نسخ رمز الدخول"
                >
                  {copied === "code" ? (
                    <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">{copied === "code" ? "تم النسخ" : "نسخ"}</span>
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label>رسالة للمندوب</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => handleCopy("message", message)}
                  aria-label="نسخ الرسالة"
                >
                  {copied === "message" ? (
                    <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                  {copied === "message" ? "تم النسخ" : "نسخ الرسالة"}
                </Button>
              </div>
              <p className="whitespace-pre-line rounded-xl bg-secondary/40 p-3 text-sm font-medium leading-relaxed text-foreground">
                {message}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button asChild variant="outline" className="h-auto min-h-10 whitespace-normal py-2.5">
                <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  إرسال عبر واتساب
                </a>
              </Button>
              <Button type="button" onClick={() => onOpenChange(false)}>
                تم
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
