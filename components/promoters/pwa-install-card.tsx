"use client"

import { useEffect, useState } from "react"
import { CheckCircle2, Download, Loader2, Share, Smartphone } from "lucide-react"
import { Button } from "@/components/ui/button"

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>
}

declare global {
  interface Window {
    __promoterInstallPrompt?: InstallPromptEvent | null
  }
}

function isStandaloneMode() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function isIOSDevice() {
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  )
}

export function PwaInstallCard() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(false)
  const [isIOS, setIsIOS] = useState(false)
  const [installing, setInstalling] = useState(false)
  const [hint, setHint] = useState("")

  useEffect(() => {
    if (isStandaloneMode()) setInstalled(true)
    setIsIOS(isIOSDevice())

    if (window.__promoterInstallPrompt) {
      setPromptEvent(window.__promoterInstallPrompt)
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault()
      const prompt = event as InstallPromptEvent
      window.__promoterInstallPrompt = prompt
      setPromptEvent(prompt)
    }

    const handleAppInstalled = () => {
      window.__promoterInstallPrompt = null
      setPromptEvent(null)
      setInstalled(true)
      setHint("")
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
    window.addEventListener("appinstalled", handleAppInstalled)
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
      window.removeEventListener("appinstalled", handleAppInstalled)
    }
  }, [])

  const handleInstall = async () => {
    if (installed || installing) return
    setHint("")

    if (promptEvent) {
      setInstalling(true)
      try {
        await promptEvent.prompt()
        const choice = await promptEvent.userChoice
        if (choice.outcome === "accepted") {
          setInstalled(true)
        }
        window.__promoterInstallPrompt = null
        setPromptEvent(null)
        if (choice.outcome === "dismissed") {
          setHint("تم إلغاء التثبيت. يمكنك إعادة المحاولة لاحقاً من زر التثبيت.")
        }
      } catch {
        window.__promoterInstallPrompt = null
        setPromptEvent(null)
        setHint("تعذر فتح نافذة التثبيت. اتبع خطوات التثبيت اليدوية أدناه.")
      } finally {
        setInstalling(false)
      }
      return
    }

    setHint(
      isIOS
        ? "على آيفون: اضغط زر المشاركة في سفاري ثم اختر «إضافة إلى الشاشة الرئيسية»."
        : "افتح قائمة المتصفح (⋮) ثم اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».",
    )
  }

  return (
    <section
      aria-labelledby="pwa-install-title"
      className="mt-5 rounded-[2rem] border border-border bg-card p-5 shadow-lg shadow-primary/5 sm:p-6"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-strong ring-1 ring-accent/15">
          <Smartphone className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="pwa-install-title" className="text-base font-extrabold text-foreground">
            ثبّت الصفحة على هاتفك
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            أضف صفحة مندوبي الدعاية إلى الشاشة الرئيسية لتفتحها بضغطة واحدة وتعمل كتطبيق مستقل.
          </p>
        </div>
      </div>

      <Button
        type="button"
        size="lg"
        onClick={handleInstall}
        disabled={installed || installing}
        aria-describedby={hint ? "pwa-install-hint" : undefined}
        className="mt-4 h-12 w-full rounded-2xl text-base font-extrabold"
      >
        {installed ? (
          <>
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            مثبتة على جهازك
          </>
        ) : installing ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            جاري التثبيت...
          </>
        ) : (
          <>
            <Download className="h-4 w-4" aria-hidden="true" />
            تثبيت الصفحة على الهاتف
          </>
        )}
      </Button>

      {hint && (
        <p
          id="pwa-install-hint"
          role="status"
          className="mt-3 rounded-2xl border border-accent/25 bg-accent-soft px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-accent-strong"
        >
          {hint}
        </p>
      )}

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        <div className="rounded-2xl bg-muted/60 px-4 py-3">
          <p className="flex items-center gap-2 text-sm font-extrabold text-foreground">
            <Smartphone className="h-4 w-4 shrink-0 text-accent-strong" aria-hidden="true" />
            أندرويد (كروم)
          </p>
          <div className="mt-1.5 flex flex-col gap-1 text-xs leading-relaxed text-muted-foreground">
            <p>اضغط زر «تثبيت الصفحة» أعلاه، أو افتح قائمة المتصفح (⋮).</p>
            <p>اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية» ثم «تثبيت».</p>
          </div>
        </div>
        <div className="rounded-2xl bg-muted/60 px-4 py-3">
          <p className="flex items-center gap-2 text-sm font-extrabold text-foreground">
            <Share className="h-4 w-4 shrink-0 text-accent-strong" aria-hidden="true" />
            آيفون (سفاري)
          </p>
          <div className="mt-1.5 flex flex-col gap-1 text-xs leading-relaxed text-muted-foreground">
            <p>اضغط زر المشاركة (المربع مع سهم للأعلى) أسفل سفاري.</p>
            <p>اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».</p>
          </div>
        </div>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        إن كان الرابط مفتوحاً داخل تطبيق مدمج (واتساب مثلاً)، افتحه أولاً في كروم أو سفاري ثم ثبّته.
      </p>
    </section>
  )
}
