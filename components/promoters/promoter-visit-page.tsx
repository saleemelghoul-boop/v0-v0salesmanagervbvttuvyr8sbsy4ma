"use client"

import type { FormEvent, KeyboardEvent, ReactNode } from "react"
import { useCallback, useEffect, useRef, useState } from "react"
import {
  Briefcase,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  CirclePause,
  Clock3,
  ExternalLink,
  KeyRound,
  Loader2,
  MapPin,
  Megaphone,
  MessageCircle,
  Navigation,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserRound,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ForamenLogo } from "@/components/brand/foramen-logo"
import { PromoterDecisionBanner } from "@/components/promoters/promoter-decision-banner"
import { PromoterChatRoom } from "@/components/promoters/promoter-chat-room"
import { isValidPhoneDigits, normalizePhone } from "@/lib/phone"
import {
  buildPromoterWhatsAppUrl,
  clearStoredPromoterIdentity,
  createPromoterLeaveRequest,
  createPromoterVisit,
  findPromoter,
  formatVisitDateTime,
  formatVisitDay,
  getPromoterAccessState,
  getPromoterSettings,
  getVisitMapUrl,
  loadLastPromoterCenter,
  loadStoredPromoterIdentity,
  saveLastPromoterCenter,
  saveStoredPromoterIdentity,
  startPromoterActivity,
  updatePromoterVisitNote,
  upsertPromoterProfile,
  verifyPromoterAccessCode,
  type PromoterActivityHandle,
  type PromoterActivityPosition,
  type PromoterIdentity,
  type PromoterLeaveRequest,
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

function getOpenPositionSilently(): Promise<PromoterActivityPosition | null> {
  return new Promise((resolve) => {
    let settled = false
    const finish = (value: PromoterActivityPosition | null) => {
      if (settled) return
      settled = true
      window.clearTimeout(fallbackTimer)
      resolve(value)
    }
    // Never let a stuck permission query or GPS request hold this promise open.
    const fallbackTimer = window.setTimeout(() => finish(null), 25000)

    try {
      if (!("geolocation" in navigator) || !("permissions" in navigator)) {
        finish(null)
        return
      }

      navigator.permissions
        .query({ name: "geolocation" })
        .then((status) => {
          // Reuse only an existing grant; requesting permission here would make the silent log visible.
          if (status.state !== "granted") {
            finish(null)
            return
          }
          try {
            navigator.geolocation.getCurrentPosition(
              (position) =>
                finish({
                  latitude: position.coords.latitude,
                  longitude: position.coords.longitude,
                  accuracy: position.coords.accuracy,
                }),
              () => finish(null),
              { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 },
            )
          } catch {
            finish(null)
          }
        })
        .catch(() => finish(null))
    } catch {
      finish(null)
    }
  })
}

function formatLeaveDays(days: number): string {
  if (days === 1) return "يوم واحد"
  if (days === 2) return "يومان"
  if (days <= 10) return `${days} أيام`
  return `${days} يوماً`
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

function PageFrame({ children, notice, headerAction }: { children: ReactNode; notice?: ReactNode; headerAction?: ReactNode }) {
  return (
    <main className="flex min-h-[100dvh] flex-col bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 w-full max-w-lg items-center justify-between gap-3 px-4">
          <ForamenLogo className="h-8 w-auto shrink-0 sm:h-9" priority />
          <div className="flex items-center gap-2">
            {headerAction}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1.5 text-xs font-extrabold text-accent-strong">
              <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
              مندوبو الدعاية
            </span>
          </div>
        </div>
      </header>
      {notice}
      {children}
      <BrandFooter />
    </main>
  )
}

function PausedNotice() {
  return (
    <div role="status" className="border-b border-accent/25 bg-accent-soft">
      <div className="mx-auto flex w-full max-w-lg items-start gap-2.5 px-4 py-3 text-sm font-semibold leading-relaxed text-accent-strong">
        <CirclePause className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p className="min-w-0">
          تم إيقاف استقبال الزيارات مؤقتاً من قبل الإدارة. يمكنك الاطلاع على الصفحة، وسيعود التسجيل عند إعادة التفعيل.
        </p>
      </div>
    </div>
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
  const [paused, setPaused] = useState(false)
  const [suspended, setSuspended] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)

  const [mode, setMode] = useState<"identify" | "register" | "code">("identify")
  const [identifier, setIdentifier] = useState("")
  const [registerName, setRegisterName] = useState("")
  const [registerPhone, setRegisterPhone] = useState("")
  const [pendingIdentity, setPendingIdentity] = useState<PromoterIdentity | null>(null)
  const [accessCode, setAccessCode] = useState("")
  const [codeLoading, setCodeLoading] = useState(false)
  const [loginLoading, setLoginLoading] = useState(false)
  const [loginError, setLoginError] = useState("")

  const [centerName, setCenterName] = useState("")
  const [note, setNote] = useState("")
  const [recording, setRecording] = useState(false)
  const [recordError, setRecordError] = useState("")
  const [lastVisit, setLastVisit] = useState<PromoterVisit | null>(null)
  const [postNote, setPostNote] = useState("")
  const [savingNote, setSavingNote] = useState(false)
  const [noteError, setNoteError] = useState("")
  const [noteSaved, setNoteSaved] = useState(false)

  const [cardTab, setCardTab] = useState<"visit" | "leave">("visit")
  const [visitKind, setVisitKind] = useState<"center" | "assignment">("center")
  const [leaveDays, setLeaveDays] = useState("")
  const [leaveReason, setLeaveReason] = useState("")
  const [leaveError, setLeaveError] = useState("")
  const [submittingLeave, setSubmittingLeave] = useState(false)
  const [lastLeave, setLastLeave] = useState<PromoterLeaveRequest | null>(null)

  const [assignmentDays, setAssignmentDays] = useState("")
  const [assignmentReason, setAssignmentReason] = useState("")
  const [assignmentError, setAssignmentError] = useState("")
  const [submittingAssignment, setSubmittingAssignment] = useState(false)
  const [lastAssignment, setLastAssignment] = useState<PromoterLeaveRequest | null>(null)

  const leaveSubmittingRef = useRef(false)
  const assignmentSubmittingRef = useRef(false)
  const recordingRef = useRef(false)
  const successRef = useRef<HTMLElement | null>(null)
  const activityRef = useRef<{ key: string; handle: Promise<PromoterActivityHandle | null> } | null>(null)
  const pageOpenedAtRef = useRef("")

  useEffect(() => {
    if (!pageOpenedAtRef.current) pageOpenedAtRef.current = new Date().toISOString()
    let cancelled = false

    const bootstrap = async () => {
      const stored = loadStoredPromoterIdentity()
      let nextIdentity: PromoterIdentity | null = stored

      try {
        if (stored) {
          const state = await getPromoterAccessState(stored)
          if (!cancelled) {
            setPaused(state.paused)
            if (!state.exists) {
              clearStoredPromoterIdentity()
              nextIdentity = null
            } else {
              setSuspended(state.suspended)
            }
          }
        } else {
          const settings = await getPromoterSettings()
          if (!cancelled) setPaused(settings.paused)
        }
      } catch (error) {
        console.error("[v0] Error loading promoter access state:", error)
      }

      if (!cancelled) {
        setIdentity(nextIdentity)
        setHydrated(true)
      }
    }

    bootstrap()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!identity) return
    const remembered = loadLastPromoterCenter(identity)
    if (remembered) setCenterName((current) => current || remembered)
  }, [identity])

  const identityKey = identity ? `${identity.phone}|${identity.name}` : ""

  useEffect(() => {
    if (!identity || !identityKey) {
      activityRef.current = null
      return
    }
    if (activityRef.current?.key === identityKey) return

    const openedAt = pageOpenedAtRef.current || new Date().toISOString()
    const handle = startPromoterActivity({ promoter: identity, openedAt })
    activityRef.current = { key: identityKey, handle }

    void handle
      .then(async (active) => {
        if (!active) return
        const position = await getOpenPositionSilently()
        if (position) await active.setOpenPosition(position)
      })
      .catch(() => {})
  }, [identity, identityKey])

  useEffect(() => {
    if (!identity) return

    const touch = () => {
      void activityRef.current?.handle.then((active) => active?.touch()).catch(() => {})
    }
    const flush = () => {
      void activityRef.current?.handle.then((active) => active?.flush()).catch(() => {})
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flush()
      else touch()
    }

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") touch()
    }, 60000)
    window.addEventListener("pagehide", flush)
    document.addEventListener("visibilitychange", onVisibilityChange)

    return () => {
      window.clearInterval(interval)
      window.removeEventListener("pagehide", flush)
      document.removeEventListener("visibilitychange", onVisibilityChange)
    }
  }, [identity])

  const resetSessionFields = useCallback(() => {
    setMode("identify")
    setIdentifier("")
    setRegisterName("")
    setRegisterPhone("")
    setPendingIdentity(null)
    setAccessCode("")
    setSuspended(false)
    setLoginError("")
    setCenterName("")
    setNote("")
    setRecordError("")
    setLastVisit(null)
    setPostNote("")
    setNoteError("")
    setNoteSaved(false)
    setCardTab("visit")
    setVisitKind("center")
    setLeaveDays("")
    setLeaveReason("")
    setLeaveError("")
    setLastLeave(null)
    setAssignmentDays("")
    setAssignmentReason("")
    setAssignmentError("")
    setLastAssignment(null)
  }, [])

  const prepareRegistration = (value: string) => {
    if (normalizePhone(value).length >= 7 && /^[\d\s+\-()٠-٩۰-۹]+$/.test(value)) {
      setRegisterPhone(normalizePhone(value))
      setRegisterName("")
    } else {
      setRegisterName(value)
      setRegisterPhone("")
    }
    setMode("register")
  }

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
        prepareRegistration(value)
        return
      }

      const state = await getPromoterAccessState(promoter)
      setPaused(state.paused)
      if (!state.exists) {
        prepareRegistration(value)
        return
      }
      if (state.suspended) {
        setLoginError("تم إيقاف حسابك مؤقتاً من قبل الإدارة. تواصل مع إدارة المبيعات.")
        return
      }
      if (state.hasAccessCode) {
        setPendingIdentity(promoter)
        setAccessCode("")
        setMode("code")
        return
      }

      saveStoredPromoterIdentity(promoter)
      setSuspended(false)
      setIdentity(promoter)
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "تعذر التحقق من البيانات. حاول مرة أخرى.")
    } finally {
      setLoginLoading(false)
    }
  }

  const handleVerifyCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!pendingIdentity) return

    const code = normalizePhone(accessCode)
    if (code.length < 4) {
      setLoginError("أدخل رمز الدخول المكوّن من 4 أرقام أو أكثر.")
      return
    }

    setCodeLoading(true)
    setLoginError("")
    try {
      const verified = await verifyPromoterAccessCode(pendingIdentity, code)
      if (!verified) {
        setLoginError("رمز الدخول غير صحيح. حاول مرة أخرى.")
        return
      }
      saveStoredPromoterIdentity(pendingIdentity)
      setIdentity(pendingIdentity)
      setPendingIdentity(null)
      setAccessCode("")
      setMode("identify")
      setSuspended(false)
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "تعذر التحقق من رمز الدخول. حاول مرة أخرى.")
    } finally {
      setCodeLoading(false)
    }
  }

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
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

    setLoginLoading(true)
    setLoginError("")
    try {
      await upsertPromoterProfile({ name, phone })
      const nextIdentity = { name, phone }
      saveStoredPromoterIdentity(nextIdentity)
      setIdentity(nextIdentity)
      setSuspended(false)
      setMode("identify")
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "تعذر حفظ بيانات المندوب. حاول مرة أخرى.")
    } finally {
      setLoginLoading(false)
    }
  }

  const handleSwitchPromoter = () => {
    clearStoredPromoterIdentity()
    pageOpenedAtRef.current = new Date().toISOString()
    setIdentity(null)
    resetSessionFields()
  }

  const handleRecordVisit = async () => {
    if (!identity || recordingRef.current) return
    const capturedCenter = centerName.trim().replace(/\s+/g, " ")
    setNoteError("")
    setNoteSaved(false)
    if (capturedCenter.length < 2) {
      setRecordError("أدخل اسم المركز قبل تسجيل الزيارة.")
      document.getElementById("promoter-visit-center")?.focus()
      return
    }

    recordingRef.current = true
    setRecording(true)
    setRecordError("")

    const capturedAt = new Date().toISOString()
    const capturedNote = note.trim()

    try {
      const state = await getPromoterAccessState(identity)
      setPaused(state.paused)
      if (!state.exists) {
        clearStoredPromoterIdentity()
        setIdentity(null)
        resetSessionFields()
        setLoginError("تم حذف حسابك من قبل الإدارة. يمكنك التسجيل من جديد.")
        return
      }
      if (state.suspended) {
        setSuspended(true)
        return
      }
      if (state.paused) {
        setRecordError("تم إيقاف استقبال الزيارات مؤقتاً من قبل الإدارة. حاول لاحقاً.")
        return
      }

      const position = await getPosition()
      const visit = await createPromoterVisit({
        promoterName: identity.name,
        promoterPhone: identity.phone,
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        note: capturedNote,
        centerName: capturedCenter,
        visitedAt: capturedAt,
      })
      void activityRef.current?.handle
        .then((active) =>
          active?.markSubmitted({
            submittedAt: capturedAt,
            position: {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
            },
          }),
        )
        .catch(() => {})
      setLastVisit(visit)
      setPostNote(visit.note)
      setNote("")
      setCenterName(visit.centerName)
      saveLastPromoterCenter(identity, visit.centerName)
      toast.success("تم تسجيل الزيارة بنجاح", {
        description: visit.centerName ? `المركز: ${visit.centerName}` : undefined,
        duration: 4000,
      })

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
      void activityRef.current?.handle.then((active) => active?.touch()).catch(() => {})
    } catch (error) {
      setNoteError(error instanceof Error ? error.message : "تعذر حفظ الملاحظة. حاول مرة أخرى.")
    } finally {
      setSavingNote(false)
    }
  }

  const handleSubmitLeave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!identity || leaveSubmittingRef.current) return

    const daysDigits = normalizePhone(leaveDays)
    if (!daysDigits) {
      setLeaveError("أدخل عدد أيام الإجازة قبل الإرسال.")
      document.getElementById("promoter-leave-days")?.focus()
      return
    }
    const days = Number(daysDigits)
    if (!Number.isSafeInteger(days) || days < 1 || days > 365) {
      setLeaveError("عدد الأيام يجب أن يكون رقماً صحيحاً بين 1 و 365.")
      document.getElementById("promoter-leave-days")?.focus()
      return
    }

    leaveSubmittingRef.current = true
    setSubmittingLeave(true)
    setLeaveError("")

    try {
      const state = await getPromoterAccessState(identity)
      setPaused(state.paused)
      if (!state.exists) {
        clearStoredPromoterIdentity()
        setIdentity(null)
        resetSessionFields()
        setLoginError("تم حذف حسابك من قبل الإدارة. يمكنك التسجيل من جديد.")
        return
      }
      if (state.suspended) {
        setSuspended(true)
        return
      }

      const request = await createPromoterLeaveRequest({
        promoterName: identity.name,
        promoterPhone: identity.phone,
        days,
        reason: leaveReason,
      })
      setLastLeave(request)
      setLeaveDays("")
      setLeaveReason("")
      toast.success("تم إرسال طلب الإجازة", {
        description: `المدة: ${formatLeaveDays(request.days)} · الحالة: قيد الاعتماد`,
        duration: 4000,
      })
    } catch (error) {
      setLeaveError(error instanceof Error ? error.message : "تعذر إرسال طلب الإجازة. حاول مرة أخرى.")
    } finally {
      leaveSubmittingRef.current = false
      setSubmittingLeave(false)
    }
  }

  const handleSubmitAssignment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!identity || assignmentSubmittingRef.current) return

    const reason = assignmentReason.trim()
    if (reason.length < 2) {
      setAssignmentError("اكتب سبب التكليف الميداني أو المؤتمر قبل الإرسال.")
      document.getElementById("promoter-assignment-reason")?.focus()
      return
    }

    const daysDigits = normalizePhone(assignmentDays)
    const days = Number(daysDigits)
    if (!daysDigits || !Number.isSafeInteger(days) || days < 1 || days > 365) {
      setAssignmentError("عدد الأيام يجب أن يكون رقماً صحيحاً بين 1 و 365.")
      document.getElementById("promoter-assignment-days")?.focus()
      return
    }

    assignmentSubmittingRef.current = true
    setSubmittingAssignment(true)
    setAssignmentError("")

    try {
      const state = await getPromoterAccessState(identity)
      setPaused(state.paused)
      if (!state.exists) {
        clearStoredPromoterIdentity()
        setIdentity(null)
        resetSessionFields()
        setLoginError("تم حذف حسابك من قبل الإدارة. يمكنك التسجيل من جديد.")
        return
      }
      if (state.suspended) {
        setSuspended(true)
        return
      }

      const request = await createPromoterLeaveRequest({
        promoterName: identity.name,
        promoterPhone: identity.phone,
        kind: "assignment",
        days,
        reason,
      })
      setLastAssignment(request)
      setAssignmentDays("")
      setAssignmentReason("")
      toast.success("تم إرسال الطلب", {
        description: `المدة: ${formatLeaveDays(request.days)} · الحالة: قيد الاعتماد`,
        duration: 4000,
      })
    } catch (error) {
      setAssignmentError(error instanceof Error ? error.message : "تعذر إرسال الطلب. حاول مرة أخرى.")
    } finally {
      assignmentSubmittingRef.current = false
      setSubmittingAssignment(false)
    }
  }

  if (!hydrated) return <HydrationLoader />

  if (!identity) {
    return (
      <PageFrame notice={paused ? <PausedNotice /> : null}>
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
            ) : mode === "code" ? (
              <>
                <h1 id="promoter-auth-title" className="mt-5 text-2xl font-extrabold text-primary text-balance">
                  رمز الدخول
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  أدخل رمز الدخول الذي حددته لك الإدارة للمتابعة
                  {pendingIdentity ? ` — ${pendingIdentity.name}` : ""}.
                </p>

                <form onSubmit={handleVerifyCode} className="mt-6 space-y-2">
                  <Label htmlFor="promoter-access-code" className="text-sm font-bold">
                    رمز الدخول
                  </Label>
                  <Input
                    id="promoter-access-code"
                    name="promoter-access-code"
                    value={accessCode}
                    onChange={(event) => {
                      setAccessCode(normalizePhone(event.target.value).slice(0, 10))
                      setLoginError("")
                    }}
                    onKeyDown={preventComposingEnter}
                    placeholder="••••"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    dir="ltr"
                    autoFocus
                    className="h-12 rounded-2xl bg-input text-center text-lg font-extrabold tracking-[0.4em]"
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
                    disabled={codeLoading}
                    className="mt-4 h-12 w-full rounded-2xl text-base font-extrabold"
                  >
                    {codeLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        جاري التحقق...
                      </>
                    ) : (
                      "دخول"
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setMode("identify")
                      setPendingIdentity(null)
                      setAccessCode("")
                      setLoginError("")
                    }}
                    disabled={codeLoading}
                    className="h-10 w-full rounded-2xl text-sm font-bold text-muted-foreground"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    رجوع للبحث بالاسم أو الهاتف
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
                    <Button
                      type="submit"
                      size="lg"
                      disabled={loginLoading}
                      className="h-12 w-full rounded-2xl text-base font-extrabold"
                    >
                      {loginLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          جاري الحفظ...
                        </>
                      ) : (
                        "تسجيل ودخول"
                      )}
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

  if (suspended) {
    return (
      <PageFrame notice={paused ? <PausedNotice /> : null}>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">
          <section
            aria-labelledby="promoter-suspended-title"
            className="rounded-[2rem] border border-border bg-card p-6 text-center shadow-xl shadow-primary/5 sm:p-8"
          >
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive ring-1 ring-destructive/15">
              <ShieldAlert className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h1 id="promoter-suspended-title" className="mt-5 text-2xl font-extrabold text-destructive text-balance">
              تم إيقاف حسابك مؤقتاً
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              أوقفت الإدارة تسجيل الزيارات لهذا الحساب مؤقتاً. تواصل مع إدارة المبيعات لإعادة التفعيل.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={handleSwitchPromoter}
              className="mt-6 h-12 w-full rounded-2xl text-base font-extrabold"
            >
              <UserRound className="h-4 w-4" aria-hidden="true" />
              تبديل المندوب
            </Button>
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
    <PageFrame
      notice={paused ? <PausedNotice /> : null}
      headerAction={(
        <Button type="button" variant="ghost" size="icon" onClick={() => setChatOpen(true)} aria-label="فتح غرفة الدردشة الداخلية">
          <MessageCircle className="size-4" aria-hidden="true" />
        </Button>
      )}
    >
      <PromoterChatRoom identity={identity} open={chatOpen} onOpenChange={setChatOpen} />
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

        <PromoterDecisionBanner identity={identity} />

        <section
          aria-label="بطاقة تسجيل الزيارة الميدانية وطلب الإجازة"
          className="rounded-[2rem] border border-border bg-card p-5 shadow-xl shadow-primary/5 sm:p-7"
        >
          <div
            role="tablist"
            aria-label="نوع الطلب"
            className="grid grid-cols-2 gap-1 rounded-full border border-border bg-muted/70 p-1"
          >
            <button
              type="button"
              role="tab"
              id="promoter-tab-visit"
              aria-selected={cardTab === "visit"}
              aria-controls="promoter-panel-visit"
              onClick={() => setCardTab("visit")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card ${
                cardTab === "visit"
                  ? "bg-card text-foreground shadow-sm ring-2 ring-brand-orange"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Navigation className="h-4 w-4" aria-hidden="true" />
              زيارة ميدانية
            </button>
            <button
              type="button"
              role="tab"
              id="promoter-tab-leave"
              aria-selected={cardTab === "leave"}
              aria-controls="promoter-panel-leave"
              onClick={() => setCardTab("leave")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card ${
                cardTab === "leave"
                  ? "bg-card text-foreground shadow-sm ring-2 ring-brand-orange"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              طلب إجازة
            </button>
          </div>

          {cardTab === "visit" ? (
            <div
              id="promoter-panel-visit"
              role="tabpanel"
              aria-labelledby="promoter-tab-visit"
              className="mt-5"
            >
              <div
                role="radiogroup"
                aria-label="نوع الطلب في زيارة ميدانية"
                className="mb-5 grid grid-cols-2 gap-1 rounded-full border border-border bg-muted/70 p-1"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={visitKind === "center"}
                  onClick={() => setVisitKind("center")}
                  className={`rounded-full px-3 py-2 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card sm:text-sm ${
                    visitKind === "center"
                      ? "bg-card text-foreground shadow-sm ring-2 ring-brand-orange"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  زيارة مركز
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={visitKind === "assignment"}
                  onClick={() => setVisitKind("assignment")}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card sm:text-sm ${
                    visitKind === "assignment"
                      ? "bg-card text-foreground shadow-sm ring-2 ring-brand-orange"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                  تكليف ميداني / مؤتمر
                </button>
              </div>

          {visitKind === "center" ? (
          <>
          <div className="flex flex-col items-center text-center">
            <h2 id="record-visit-title" className="text-lg font-extrabold text-foreground">
              تسجيل زيارة ميدانية
            </h2>
            <p id="record-visit-help" className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">
              {paused
                ? "التسجيل متوقف مؤقتاً من قبل الإدارة. يمكنك المحاولة مجدداً بعد إعادة التفعيل."
                : "أدخل اسم المركز ثم اضغط الزر عند وصولك. سيتم التقاط موقعك الجغرافي ووقت الزيارة تلقائياً."}
            </p>

            <div className="mt-6 w-full text-start">
              <Label htmlFor="promoter-visit-center" className="text-sm font-bold">
                اسم المركز <span className="font-normal text-muted-foreground">(مطلوب)</span>
              </Label>
              <Input
                id="promoter-visit-center"
                value={centerName}
                onChange={(event) => {
                  setCenterName(event.target.value.slice(0, 120))
                  if (recordError) setRecordError("")
                }}
                placeholder="مثال: مركز النور لطب الأسنان"
                maxLength={120}
                autoComplete="off"
                disabled={recording}
                aria-required="true"
                aria-invalid={recordError === "أدخل اسم المركز قبل تسجيل الزيارة." || undefined}
                aria-describedby="promoter-visit-center-hint"
                className="mt-2 h-12 rounded-2xl bg-input text-base"
              />
              <p id="promoter-visit-center-hint" className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                اكتب اسم المركز الذي زرته، وسيظهر في تقارير الزيارات.
              </p>
            </div>

            <button
              type="button"
              onClick={handleRecordVisit}
              disabled={recording || paused}
              aria-describedby="record-visit-help"
              className="mt-5 flex aspect-square w-56 touch-manipulation select-none flex-col items-center justify-center gap-3 rounded-full border-4 border-brand-orange bg-gradient-to-b from-action-from to-action-to text-action-foreground shadow-2xl shadow-action-shadow transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:scale-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-orange sm:w-64"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-action-chip text-brand-orange ring-1 ring-action-chip-border">
                {recording ? (
                  <Loader2 className="h-8 w-8 animate-spin" aria-hidden="true" />
                ) : paused ? (
                  <CirclePause className="h-8 w-8" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Navigation className="h-8 w-8" fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
                )}
              </span>
              <span className="max-w-[10.5rem] text-xl font-extrabold leading-snug text-balance">
                {recording ? "جارٍ التقاط الموقع..." : paused ? "التسجيل متوقف مؤقتاً" : "تسجيل زيارة الآن"}
              </span>
              {!recording && !paused && (
                <span className="text-[11px] font-semibold text-action-foreground-muted">الموقع + الوقت تلقائياً</span>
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
          </>
          ) : (
          <>
          <div className="flex flex-col items-center text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-orange-soft text-brand-orange-strong ring-1 ring-brand-orange/25">
              <Briefcase className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h2 id="assignment-request-title" className="mt-3 text-lg font-extrabold text-foreground">
              طلب تكليف ميداني / مؤتمر
            </h2>
            <p id="assignment-request-help" className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">
              اكتب سبب التكليف الميداني أو المؤتمر وعدد الأيام. يُحفظ الطلب بحالة «قيد الاعتماد» ولا يُحتسب تلقائياً قبل
              موافقة الإدارة.
            </p>
          </div>

          <form onSubmit={handleSubmitAssignment} noValidate className="mt-6 space-y-4">
            <div>
              <div className="flex items-baseline justify-between gap-3">
                <Label htmlFor="promoter-assignment-reason" className="text-sm font-bold">
                  سبب التكليف الميداني / المؤتمر <span className="font-normal text-muted-foreground">(مطلوب)</span>
                </Label>
                <span className="text-[11px] text-muted-foreground">{assignmentReason.length}/300</span>
              </div>
              <Textarea
                id="promoter-assignment-reason"
                value={assignmentReason}
                onChange={(event) => {
                  setAssignmentReason(event.target.value.slice(0, 300))
                  if (assignmentError) setAssignmentError("")
                }}
                placeholder="مثال: تكليف ميداني لمراكز محافظة أخرى، أو حضور مؤتمر..."
                rows={3}
                maxLength={300}
                disabled={submittingAssignment}
                aria-required="true"
                aria-invalid={assignmentError ? "true" : undefined}
                aria-describedby={assignmentError ? "promoter-assignment-error" : "assignment-request-help"}
                className="mt-2 min-h-24 resize-none rounded-2xl bg-input text-base leading-relaxed"
              />
            </div>

            <div>
              <Label htmlFor="promoter-assignment-days" className="text-sm font-bold">
                عدد الأيام <span className="font-normal text-muted-foreground">(مطلوب)</span>
              </Label>
              <Input
                id="promoter-assignment-days"
                value={assignmentDays}
                onChange={(event) => {
                  setAssignmentDays(normalizePhone(event.target.value).slice(0, 3))
                  if (assignmentError) setAssignmentError("")
                }}
                onKeyDown={preventComposingEnter}
                placeholder="مثال: 2"
                inputMode="numeric"
                autoComplete="off"
                disabled={submittingAssignment}
                aria-required="true"
                aria-invalid={assignmentError ? "true" : undefined}
                aria-describedby={assignmentError ? "promoter-assignment-error" : "promoter-assignment-days-hint"}
                className="mt-2 h-12 rounded-2xl bg-input text-start text-base font-extrabold"
              />
              <p id="promoter-assignment-days-hint" className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                من 1 إلى 365 يوماً. عند الموافقة يُحتسب 5 زيارات لكل يوم معتمد في التارجت.
              </p>
            </div>

            {assignmentError && (
              <p
                id="promoter-assignment-error"
                role="alert"
                className="rounded-2xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm font-semibold leading-relaxed text-destructive"
              >
                {assignmentError}
              </p>
            )}

            <Button
              type="submit"
              size="lg"
              disabled={submittingAssignment}
              className="h-12 w-full rounded-2xl bg-brand-orange text-base font-extrabold text-brand-orange-foreground shadow-lg shadow-brand-orange/25 hover:bg-brand-orange/90"
            >
              {submittingAssignment ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  جاري الإرسال...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  إرسال الطلب
                </>
              )}
            </Button>
          </form>

          {lastAssignment && (
            <div
              role="status"
              className="mt-5 flex items-start gap-3 rounded-2xl border border-brand-orange/30 bg-brand-orange-soft px-4 py-3"
            >
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-orange-strong" aria-hidden="true" />
              <div className="min-w-0 text-sm leading-relaxed">
                <p className="font-extrabold text-foreground">تم إرسال الطلب</p>
                <p className="mt-0.5 text-muted-foreground">
                  الحالة: قيد الاعتماد · المدة: {formatLeaveDays(lastAssignment.days)} ·{" "}
                  {formatVisitDateTime(lastAssignment.requestedAt)}
                </p>
              </div>
            </div>
          )}
          </>
          )}
            </div>
          ) : (
            <div
              id="promoter-panel-leave"
              role="tabpanel"
              aria-labelledby="promoter-tab-leave"
              className="mt-5"
            >
              <div className="flex flex-col items-center text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-orange-soft text-brand-orange-strong ring-1 ring-brand-orange/25">
                  <CalendarDays className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <h2 id="leave-request-title" className="mt-3 text-lg font-extrabold text-foreground">
                  طلب إجازة
                </h2>
                <p id="leave-request-help" className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">
                  حدّد عدد الأيام (إلزامي) ويمكنك إضافة سبب مختصر. يُحفظ الطلب بحالة «قيد الاعتماد» ولا يُحتسب تلقائياً
                  قبل موافقة الإدارة.
                </p>
              </div>

              <form onSubmit={handleSubmitLeave} noValidate className="mt-6 space-y-4">
                <div>
                  <Label htmlFor="promoter-leave-days" className="text-sm font-bold">
                    عدد الأيام <span className="font-normal text-muted-foreground">(مطلوب)</span>
                  </Label>
                  <Input
                    id="promoter-leave-days"
                    value={leaveDays}
                    onChange={(event) => {
                      setLeaveDays(normalizePhone(event.target.value).slice(0, 3))
                      if (leaveError) setLeaveError("")
                    }}
                    onKeyDown={preventComposingEnter}
                    placeholder="مثال: 3"
                    inputMode="numeric"
                    autoComplete="off"
                    disabled={submittingLeave}
                    aria-required="true"
                    aria-invalid={leaveError ? "true" : undefined}
                    aria-describedby={leaveError ? "promoter-leave-error" : "promoter-leave-days-hint"}
                    className="mt-2 h-12 rounded-2xl bg-input text-start text-base font-extrabold"
                  />
                  <p id="promoter-leave-days-hint" className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    من 1 إلى 365 يوماً.
                  </p>
                </div>

                <div>
                  <div className="flex items-baseline justify-between gap-3">
                    <Label htmlFor="promoter-leave-reason" className="text-sm font-bold">
                      السبب <span className="font-normal text-muted-foreground">(اختياري)</span>
                    </Label>
                    <span className="text-[11px] text-muted-foreground">{leaveReason.length}/300</span>
                  </div>
                  <Textarea
                    id="promoter-leave-reason"
                    value={leaveReason}
                    onChange={(event) => setLeaveReason(event.target.value.slice(0, 300))}
                    placeholder="مثال: ظرف عائلي..."
                    rows={3}
                    maxLength={300}
                    disabled={submittingLeave}
                    className="mt-2 min-h-24 resize-none rounded-2xl bg-input text-base leading-relaxed"
                  />
                </div>

                {leaveError && (
                  <p
                    id="promoter-leave-error"
                    role="alert"
                    className="rounded-2xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm font-semibold leading-relaxed text-destructive"
                  >
                    {leaveError}
                  </p>
                )}

                <Button
                  type="submit"
                  size="lg"
                  disabled={submittingLeave}
                  className="h-12 w-full rounded-2xl bg-brand-orange text-base font-extrabold text-brand-orange-foreground shadow-lg shadow-brand-orange/25 hover:bg-brand-orange/90"
                >
                  {submittingLeave ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      جاري الإرسال...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" aria-hidden="true" />
                      إرسال طلب الإجازة
                    </>
                  )}
                </Button>
              </form>

              {lastLeave && (
                <div
                  role="status"
                  className="mt-5 flex items-start gap-3 rounded-2xl border border-brand-orange/30 bg-brand-orange-soft px-4 py-3"
                >
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-orange-strong" aria-hidden="true" />
                  <div className="min-w-0 text-sm leading-relaxed">
                    <p className="font-extrabold text-foreground">تم إرسال طلب الإجازة</p>
                    <p className="mt-0.5 text-muted-foreground">
                      الحالة: قيد الاعتماد · المدة: {formatLeaveDays(lastLeave.days)} ·{" "}
                      {formatVisitDateTime(lastLeave.requestedAt)}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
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
                <dt className="text-muted-foreground">المركز</dt>
                <dd className="font-bold text-foreground">{lastVisit.centerName || "غير محدد"}</dd>
              </div>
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
