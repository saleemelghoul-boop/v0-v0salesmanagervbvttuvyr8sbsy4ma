"use client"

import type { FormEvent, KeyboardEvent, ReactNode } from "react"
import { useCallback, useEffect, useRef, useState } from "react"
import {
  CheckCircle2,
  ChevronLeft,
  Clock3,
  ExternalLink,
  Loader2,
  MapPin,
  Megaphone,
  MessageCircle,
  ShieldCheck,
  UserRound,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ForamenLogo } from "@/components/brand/foramen-logo"
import { isValidPhoneDigits, normalizePhone } from "@/lib/phone"
import {
  buildPromoterWhatsAppUrl,
  clearStoredPromoterIdentity,
  createPromoterVisit,
  findPromoter,
  formatVisitDateTime,
  formatVisitDay,
  getVisitMapUrl,
  loadStoredPromoterIdentity,
  saveStoredPromoterIdentity,
  updatePromoterVisitNote,
  type PromoterIdentity,
  type PromoterVisit,
} from "@/lib/promoter-visits"

function preventComposingEnter(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key === "Enter" && (event.nativeEvent.isComposing || event.keyCode === 229)) {
    event.preventDefault()
  }
}

function getPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(Object.assign(new Error("geolocation-unavailable"), { code: 2 }))
      return
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    })
  })
}

function isGeolocationError(error: unknown): error is GeolocationPositionError {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "number"
  )
}

function getRecordErrorMessage(error: unknown): string {
  if (isGeolocationError(error)) {
    if (error.code === 1) {
      return "تم رفض إذن الموقع. اسمح للمتصفح بالوصول إلى موقعك ثم أعد المحاولة."
    }
    if (error.code === 2) {
      return "تعذر تحديد موقعك حالياً. تأكد من تشغيل خدمة الموقع ثم أعد المحاولة."
    }
    if (error.code === 3) {
      return "استغرق تحديد الموقع وقتاً أطول من المتوقع. حاول مرة أخرى من مكان أفضل."
    }
  }
  if (error instanceof Error && error.message && error.message !== "geolocation-unavailable") {
    return error.message
  }
  return "تعذر التقاط الموقع الجغرافي. حاول مرة أخرى."
}

function BrandFooter() {
  return (
    <footer className="mt-auto px-4 pb-6 pt-8 text-center text-[11px] text-muted-foreground">
      <p>Developed &amp; Powered by: Salim Alghoul © 2026</p>
    </footer>
  )
}

function PageFrame({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-[100dvh] flex-col bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 w-full max-w-lg items-center justify-between gap-3 px-4">
          <ForamenLogo className="h-8 w-auto shrink-0 sm:h-9" priority />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1.5 text-xs font-extrabold text-accent-strong">
            <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
            مندوبو الدعاية
          </span>
        </div>
      </header>
      {children}
      <BrandFooter />
    </main>
  )
}

function HydrationLoader() {
  return (
    <PageFrame>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-16">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-card text-primary shadow-sm ring-1 ring-border">
          <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
        </span>
        <p className="text-sm font-semibold text-muted-foreground">جاري تجهيز الصفحة...</p>
      </div>
    </PageFrame>
  )
}

export function PromoterVisitPage() {
  const [hydrated, setHydrated] = useState(false)
  const [identity, setIdentity] = useState<PromoterIdentity | null>(null)

  const [mode, setMode] = useState<"identify" | "register">("identify")
  const [identifier, setIdentifier] = useState("")
  const [registerName, setRegisterName] = useState("")
  const [registerPhone, setRegisterPhone] = useState("")
  const [loginLoading, setLoginLoading] = useState(false)
  const [loginError, setLoginError] = useState("")

  const [note, setNote] = useState("")
  const [recording, setRecording] = useState(false)
  const [recordError, setRecordError] = useState("")
  const [lastVisit, setLastVisit] = useState<PromoterVisit | null>(null)
  const [postNote, setPostNote] = useState("")
  const [savingNote, setSavingNote] = useState(false)
  const [noteError, setNoteError] = useState("")
  const [noteSaved, setNoteSaved] = useState(false)

  const recordingRef = useRef(false)
  const successRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    setIdentity(loadStoredPromoterIdentity())
    setHydrated(true)
  }, [])

  const resetSessionFields = useCallback(() => {
    setMode("identify")
    setIdentifier("")
    setRegisterName("")
    setRegisterPhone("")
    setLoginError("")
    setNote("")
    setRecordError("")
    setLastVisit(null)
    setPostNote("")
    setNoteError("")
    setNoteSaved(false)
  }, [])

  const handleIdentify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const value = identifier.trim()
    if (!value) {
      setLoginError("أدخل اسمك أو رقم هاتفك.")
      return
    }

    setLoginLoading(true)
    setLoginError("")
    try {
      const promoter = await findPromoter(value)
      if (!promoter) {
        if (normalizePhone(value).length >= 7 && /^[\d\s+\-()٠-٩۰-۹]+$/.test(value)) {
          setRegisterPhone(normalizePhone(value))
          setRegisterName("")
        } else {
          setRegisterName(value)
          setRegisterPhone("")
        }
        setMode("register")
        return
      }
      saveStoredPromoterIdentity(promoter)
      setIdentity(promoter)
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "تعذر التحقق من البيانات. حاول مرة أخرى.")
    } finally {
      setLoginLoading(false)
    }
  }

  const handleRegister = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = registerName.trim().replace(/\s+/g, " ")
    const phone = normalizePhone(registerPhone)

    if (name.length < 2) {
      setLoginError("أدخل الاسم الكامل للمندوب.")
      return
    }
    if (!isValidPhoneDigits(phone)) {
      setLoginError("أدخل رقم هاتف صحيحاً.")
      return
    }

    const nextIdentity = { name, phone }
    saveStoredPromoterIdentity(nextIdentity)
    setIdentity(nextIdentity)
    setLoginError("")
    setMode("identify")
  }

  const handleSwitchPromoter = () => {
    clearStoredPromoterIdentity()
    setIdentity(null)
    resetSessionFields()
  }

  const handleRecordVisit = async () => {
    if (!identity || recordingRef.current) return
    recordingRef.current = true
    setRecording(true)
    setRecordError("")
    setNoteError("")
    setNoteSaved(false)

    const capturedAt = new Date().toISOString()
    const capturedNote = note.trim()

    try {
      const position = await getPosition()
      const visit = await createPromoterVisit({
        promoterName: identity.name,
        promoterPhone: identity.phone,
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        note: capturedNote,
        visitedAt: capturedAt,
      })
      setLastVisit(visit)
      setPostNote(visit.note)
      setNote("")

      window.setTimeout(() => {
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        successRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" })
      }, 80)
    } catch (error) {
      setRecordError(getRecordErrorMessage(error))
    } finally {
      recordingRef.current = false
      setRecording(false)
    }
  }

  const handleSaveNote = async () => {
    if (!identity || !lastVisit || savingNote) return
    setSavingNote(true)
    setNoteError("")
    setNoteSaved(false)

    try {
      const updated = await updatePromoterVisitNote(lastVisit.id, identity.phone, postNote)
      setLastVisit(updated)
      setPostNote(updated.note)
      setNoteSaved(true)
    } catch (error) {
      setNoteError(error instanceof Error ? error.message : "تعذر حفظ الملاحظة. حاول مرة أخرى.")
    } finally {
      setSavingNote(false)
    }
  }

  if (!hydrated) return <HydrationLoader />

  if (!identity) {
    return (
      <PageFrame>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">
          <section
            aria-labelledby="promoter-auth-title"
            className="rounded-[2rem] border border-border bg-card p-6 shadow-xl shadow-primary/5 sm:p-8"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent-strong ring-1 ring-accent/15">
              <Megaphone className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
            </span>

            {mode === "identify" ? (
              <>
                <h1 id="promoter-auth-title" className="mt-5 text-2xl font-extrabold text-primary text-balance">
                  تسجيل دخول مندوب الدعاية
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  أدخل اسمك أو رقم هاتفك لتحديد هويتك. تتم هذه الخطوة مرة واحدة فقط على هذا الجهاز.
                </p>

                <form onSubmit={handleIdentify} className="mt-6 space-y-2">
                  <Label htmlFor="promoter-identifier" className="text-sm font-bold">
                    الاسم أو رقم الهاتف
                  </Label>
                  <Input
                    id="promoter-identifier"
                    name="promoter-identifier"
                    value={identifier}
                    onChange={(event) => {
                      setIdentifier(event.target.value)
                      setLoginError("")
                    }}
                    onKeyDown={preventComposingEnter}
                    placeholder="اكتب اسمك أو رقم هاتفك"
                    autoComplete="username"
                    autoFocus
                    className="h-12 rounded-2xl bg-input text-base"
                    aria-invalid={loginError ? "true" : undefined}
                    aria-describedby={loginError ? "promoter-auth-error" : undefined}
                  />
                  {loginError && (
                    <p id="promoter-auth-error" role="alert" className="pt-1 text-sm font-semibold text-destructive">
                      {loginError}
                    </p>
                  )}
                  <Button
                    type="submit"
                    size="lg"
                    disabled={loginLoading}
                    className="mt-4 h-12 w-full rounded-2xl text-base font-extrabold"
                  >
                    {loginLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        جاري التحقق...
                      </>
                    ) : (
                      "دخول"
                    )}
                  </Button>
                </form>
              </>
            ) : (
              <>
                <h1 id="promoter-auth-title" className="mt-5 text-2xl font-extrabold text-primary text-balance">
                  تسجيل مندوب جديد
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  لم نعثر على زيارات سابقة بهذا الاسم أو الرقم. أكمل بياناتك لبدء تسجيل الزيارات.
                </p>

                <form onSubmit={handleRegister} className="mt-6 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="promoter-name" className="text-sm font-bold">
                      اسم المندوب
                    </Label>
                    <Input
                      id="promoter-name"
                      name="promoter-name"
                      value={registerName}
                      onChange={(event) => {
                        setRegisterName(event.target.value)
                        setLoginError("")
                      }}
                      onKeyDown={preventComposingEnter}
                      placeholder="الاسم الكامل"
                      autoComplete="name"
                      autoFocus={!registerName}
                      className="h-12 rounded-2xl bg-input text-base"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="promoter-phone" className="text-sm font-bold">
                      رقم الهاتف
                    </Label>
                    <Input
                      id="promoter-phone"
                      name="promoter-phone"
                      value={registerPhone}
                      onChange={(event) => {
                        setRegisterPhone(event.target.value)
                        setLoginError("")
                      }}
                      onKeyDown={preventComposingEnter}
                      placeholder="09xxxxxxxx"
                      inputMode="tel"
                      autoComplete="tel"
                      dir="ltr"
                      className="h-12 rounded-2xl bg-input text-start text-base"
                    />
                  </div>
                  {loginError && (
                    <p id="promoter-auth-error" role="alert" className="text-sm font-semibold text-destructive">
                      {loginError}
                    </p>
                  )}
                  <div className="flex flex-col gap-2 pt-1">
                    <Button type="submit" size="lg" className="h-12 w-full rounded-2xl text-base font-extrabold">
                      تسجيل ودخول
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setMode("identify")
                        setLoginError("")
                      }}
                      className="h-10 w-full rounded-2xl text-sm font-bold text-muted-foreground"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      رجوع للبحث بالاسم أو الهاتف
                    </Button>
                  </div>
                </form>
              </>
            )}

            <p className="mt-6 flex items-start gap-2 rounded-2xl bg-muted/60 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" aria-hidden="true" />
              هذه الصفحة مخصصة لمندوبي الدعاية فقط، وهي مستقلة عن حسابات مندوبي المبيعات.
            </p>
          </section>
        </div>
      </PageFrame>
    )
  }

  const mapUrl = lastVisit ? getVisitMapUrl(lastVisit) : ""
  const whatsappUrl = lastVisit ? buildPromoterWhatsAppUrl(lastVisit, postNote) : ""
  const todayLabel = formatVisitDay(new Date().toISOString())
  const noteDirty = lastVisit ? postNote.trim() !== lastVisit.note : false

  return (
    <PageFrame>
      <p role="status" className="sr-only">
        {lastVisit ? "تم تسجيل الزيارة بنجاح" : ""}
      </p>

      <div className="mx-auto w-full max-w-lg flex-1 px-4 pb-6 pt-6 sm:pt-8">
        <section aria-labelledby="promoter-greeting" className="mb-6 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-accent-strong">مندوب الدعاية</p>
            <h1 id="promoter-greeting" className="mt-1 text-2xl font-extrabold leading-snug text-primary text-balance">
              أهلاً، {identity.name}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{todayLabel}</p>
          </div>
          <button
            type="button"
            onClick={handleSwitchPromoter}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-2 text-xs font-bold text-muted-foreground transition hover:border-accent/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
            تبديل المندوب
          </button>
        </section>

        <section
          aria-labelledby="record-visit-title"
          className="rounded-[2rem] border border-border bg-card p-5 shadow-xl shadow-primary/5 sm:p-7"
        >
          <div className="flex flex-col items-center text-center">
            <h2 id="record-visit-title" className="text-lg font-extrabold text-foreground">
              تسجيل زيارة ميدانية
            </h2>
            <p id="record-visit-help" className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">
              اضغط الزر عند وصولك. سيتم التقاط موقعك الجغرافي ووقت الزيارة تلقائياً.
            </p>

            <button
              type="button"
              onClick={handleRecordVisit}
              disabled={recording}
              aria-describedby="record-visit-help"
              className="mt-6 flex aspect-square w-56 touch-manipulation select-none flex-col items-center justify-center gap-3 rounded-full bg-primary text-primary-foreground shadow-2xl shadow-primary/30 ring-8 ring-accent/15 transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98] disabled:cursor-wait disabled:opacity-85 disabled:hover:scale-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:w-64"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10 text-brand-cyan ring-1 ring-white/15">
                {recording ? (
                  <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
                ) : (
                  <MapPin className="h-8 w-8" strokeWidth={1.75} aria-hidden="true" />
                )}
              </span>
              <span className="max-w-[10.5rem] text-xl font-extrabold leading-snug text-balance">
                {recording ? "جارٍ التقاط الموقع..." : "تسجيل زيارة الآن"}
              </span>
              {!recording && (
                <span className="text-[11px] font-semibold text-primary-foreground/65">الموقع + الوقت تلقائياً</span>
              )}
            </button>
          </div>

          {recordError && (
            <p
              role="alert"
              className="mt-5 rounded-2xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm font-semibold leading-relaxed text-destructive"
            >
              {recordError}
            </p>
          )}

          <div className="mt-6 border-t border-border pt-5">
            <div className="flex items-baseline justify-between gap-3">
              <Label htmlFor="promoter-visit-note" className="text-sm font-bold">
                ملاحظات الزيارة <span className="font-normal text-muted-foreground">(اختياري)</span>
              </Label>
              <span className="text-[11px] text-muted-foreground">{note.length}/500</span>
            </div>
            <Textarea
              id="promoter-visit-note"
              value={note}
              onChange={(event) => setNote(event.target.value.slice(0, 500))}
              placeholder="مثال: زيارة الصيدلية والتعريف بالمنتجات الجديدة..."
              rows={2}
              maxLength={500}
              disabled={recording}
              className="mt-2 min-h-20 resize-none rounded-2xl bg-input text-base leading-relaxed"
            />
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              يمكنك كتابة الملاحظة الآن قبل التسجيل، أو إضافتها بعد تسجيل الزيارة.
            </p>
          </div>
        </section>

        {lastVisit && (
          <section
            ref={successRef}
            aria-labelledby="visit-success-title"
            className="mt-5 rounded-[2rem] border-2 border-accent/30 bg-card p-5 shadow-lg shadow-primary/5 sm:p-6"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-strong">
                <CheckCircle2 className="h-6 w-6" strokeWidth={1.9} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 id="visit-success-title" className="text-base font-extrabold text-foreground">
                  تم تسجيل الزيارة بنجاح
                </h2>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                  {formatVisitDateTime(lastVisit.visitedAt)}
                </p>
              </div>
            </div>

            <dl className="mt-4 grid gap-2.5 rounded-2xl bg-muted/60 px-4 py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-muted-foreground">الموقع على الخريطة</dt>
                <dd>
                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1.5 text-xs font-extrabold text-accent-strong transition hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                  >
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    فتح على الخريطة
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-muted-foreground">الإحداثيات</dt>
                <dd dir="ltr" className="font-mono text-xs text-foreground/75">
                  {lastVisit.latitude.toFixed(5)}, {lastVisit.longitude.toFixed(5)}
                </dd>
              </div>
            </dl>

            <div className="mt-4">
              <Label htmlFor="promoter-post-note" className="text-sm font-bold">
                ملاحظة الزيارة <span className="font-normal text-muted-foreground">(اختياري)</span>
              </Label>
              <Textarea
                id="promoter-post-note"
                value={postNote}
                onChange={(event) => {
                  setPostNote(event.target.value.slice(0, 500))
                  setNoteSaved(false)
                  setNoteError("")
                }}
                placeholder="أضف ملاحظة عن الزيارة..."
                rows={2}
                maxLength={500}
                className="mt-2 min-h-20 resize-none rounded-2xl bg-input text-base leading-relaxed"
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <p
                  role={noteError ? "alert" : "status"}
                  className={
                    noteError
                      ? "text-xs font-semibold text-destructive"
                      : noteSaved
                        ? "text-xs font-semibold text-accent-strong"
                        : "text-xs text-muted-foreground"
                  }
                >
                  {noteError
                    ? noteError
                    : noteSaved
                      ? "تم حفظ الملاحظة"
                      : noteDirty
                        ? "لديك تغيير غير محفوظ"
                        : ""}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleSaveNote}
                  disabled={savingNote || !noteDirty}
                  className="rounded-full px-4 font-bold"
                >
                  {savingNote ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      جاري الحفظ...
                    </>
                  ) : (
                    "حفظ الملاحظة"
                  )}
                </Button>
              </div>
            </div>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-full border-2 border-accent/40 bg-accent-soft px-5 text-sm font-extrabold text-accent-strong transition hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            >
              <MessageCircle className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              مشاركة في الواتساب
            </a>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              تفتح واتساب برسالة جاهزة تتضمن اسمك وموقعك ووقت الزيارة والملاحظة.
            </p>
          </section>
        )}
      </div>
    </PageFrame>
  )
}
