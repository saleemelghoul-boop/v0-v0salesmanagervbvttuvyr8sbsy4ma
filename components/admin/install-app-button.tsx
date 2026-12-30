"use client"

import { useEffect, useState } from "react"
import { Check, Download, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useLanguage } from "@/lib/language-context"
import { cn } from "@/lib/utils"

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>
}

declare global {
  interface Window {
    __installPromptEvent?: BeforeInstallPromptEvent | null
  }
}

function isStandaloneMode() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

export function InstallAppButton({ className }: { className?: string }) {
  const { t } = useLanguage()
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(false)
  const [installing, setInstalling] = useState(false)

  useEffect(() => {
    if (isStandaloneMode()) setInstalled(true)
    if (window.__installPromptEvent) setPromptEvent(window.__installPromptEvent)

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault()
      const prompt = event as BeforeInstallPromptEvent
      window.__installPromptEvent = prompt
      setPromptEvent(prompt)
    }

    const handleAppInstalled = () => {
      window.__installPromptEvent = null
      setPromptEvent(null)
      setInstalled(true)
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
    window.addEventListener("appinstalled", handleAppInstalled)
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
      window.removeEventListener("appinstalled", handleAppInstalled)
    }
  }, [])

  const handleInstall = async () => {
    if (!promptEvent || installed || installing) return
    setInstalling(true)
    try {
      await promptEvent.prompt()
      const choice = await promptEvent.userChoice
      if (choice.outcome === "accepted") setInstalled(true)
    } catch {
      // The browser can invalidate a consumed prompt; wait for the next install prompt event.
    } finally {
      window.__installPromptEvent = null
      setPromptEvent(null)
      setInstalling(false)
    }
  }

  const label = installed
    ? t("hub.installAppDone")
    : installing
      ? t("hub.installAppInstalling")
      : t("hub.installApp")

  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => void handleInstall()}
      disabled={installed || installing || !promptEvent}
      aria-label={label}
      className={cn(
        "h-11 shrink-0 gap-2 rounded-xl px-4 text-sm font-bold has-[>svg]:px-4",
        className,
      )}
    >
      {installing ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : installed ? (
        <Check className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Download className="h-4 w-4" aria-hidden="true" />
      )}
      <span>{label}</span>
    </Button>
  )
}
