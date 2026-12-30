"use client"

import { useState } from "react"
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Pause,
  Send,
  Smartphone,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useToast } from "@/hooks/use-toast"
import { useNotificationContext } from "@/lib/notification-context"

function useNotificationActivation() {
  const context = useNotificationContext()
  const { toast } = useToast()
  const [guidanceOpen, setGuidanceOpen] = useState(false)

  const isEnabled = context.pushState === "granted" && !context.muted

  const activate = async () => {
    const state = context.pushState
    if (state === "loading" || state === "enabling") return

    if (state === "granted") {
      if (context.muted) {
        const enabled = await context.enableNotifications()
        if (enabled) {
          toast({ title: "تم تشغيل الإشعارات", description: "ستصلك التنبيهات الفورية على هذا الجهاز." })
        }
      } else {
        setGuidanceOpen(true)
      }
      return
    }

    if (state === "default") {
      const enabled = await context.enableNotifications()
      if (enabled) {
        toast({ title: "تم تفعيل الإشعارات", description: "ستصلك التنبيهات الفورية على هذا الجهاز." })
      } else {
        setGuidanceOpen(true)
      }
      return
    }

    setGuidanceOpen(true)
  }

  return { context, toast, guidanceOpen, setGuidanceOpen, activate, isEnabled }
}

function NotificationGuidanceDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { context, toast } = useNotificationActivation()
  const { pushState, muted } = context
  const [requesting, setRequesting] = useState(false)

  const handleRequest = async () => {
    setRequesting(true)
    try {
      const enabled = await context.enableNotifications()
      if (enabled) {
        onOpenChange(false)
        toast({ title: "تم تفعيل الإشعارات", description: "ستصلك التنبيهات الفورية على هذا الجهاز." })
      }
    } finally {
      setRequesting(false)
    }
  }

  const handleTest = async () => {
    const sent = await context.sendTestNotification()
    toast(
      sent
        ? { title: "تم إرسال إشعار تجريبي", description: "تفقّد مركز إشعارات الجهاز." }
        : {
            title: "تعذر إرسال الإشعار التجريبي",
            description: "تأكد من منح إذن الإشعارات للمتصفح.",
            variant: "destructive",
          },
    )
  }

  const handlePause = () => {
    context.disableNotifications()
    onOpenChange(false)
    toast({ title: "تم إيقاف الإشعارات مؤقتاً", description: "يمكنك تشغيلها مجدداً في أي وقت." })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" dir="rtl">
        {pushState === "granted" && !muted && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-primary" aria-hidden="true" />
                الإشعارات مفعّلة
              </DialogTitle>
              <DialogDescription>
                ستصلك إشعارات فورية على هذا الجهاز عند وصول طلبية جديدة أو تعديلها أو رفع حوالة، وعند
                طباعة طلبياتك أو اعتماد/رفض حوالاتك.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="flex-col gap-2 sm:flex-col">
              <Button type="button" className="w-full" onClick={() => void handleTest()}>
                <Send className="ml-2 h-4 w-4" aria-hidden="true" />
                إرسال إشعار تجريبي
              </Button>
              <Button type="button" variant="outline" className="w-full" onClick={handlePause}>
                <Pause className="ml-2 h-4 w-4" aria-hidden="true" />
                إيقاف الإشعارات مؤقتاً
              </Button>
            </DialogFooter>
          </>
        )}

        {pushState === "granted" && muted && (
          <>
            <DialogHeader>
              <DialogTitle>الإشعارات متوقفة مؤقتاً</DialogTitle>
              <DialogDescription>
                أوقفت الإشعارات على هذا الجهاز. يمكنك إعادة تشغيلها بضغطة واحدة دون تغيير إعدادات
                المتصفح.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" className="w-full" onClick={() => void handleRequest()}>
                <BellRing className="ml-2 h-4 w-4" aria-hidden="true" />
                تشغيل الإشعارات
              </Button>
            </DialogFooter>
          </>
        )}

        {(pushState === "default" || pushState === "enabling") && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <BellRing className="h-5 w-5 text-primary" aria-hidden="true" />
                تفعيل الإشعارات الفورية
              </DialogTitle>
              <DialogDescription>
                سيطلب المتصفح إذنك مرة واحدة. بعد السماح ستظهر الإشعارات الفورية على هذا الجهاز عند
                كل حدث جديد، مع منع التكرار لنفس الحدث.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                type="button"
                className="w-full"
                onClick={() => void handleRequest()}
                disabled={requesting || pushState === "enabling"}
              >
                {requesting || pushState === "enabling" ? (
                  <Loader2 className="ml-2 h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <BellRing className="ml-2 h-4 w-4" aria-hidden="true" />
                )}
                طلب إذن الإشعارات
              </Button>
            </DialogFooter>
          </>
        )}

        {pushState === "denied" && (
          <>
            <DialogHeader>
              <DialogTitle>الإشعارات محظورة من المتصفح</DialogTitle>
              <DialogDescription>
                رفضتَ إذن الإشعارات لهذا الموقع سابقاً، لذا لن يظهر طلب الإذن مرة أخرى تلقائياً.
              </DialogDescription>
            </DialogHeader>
            <ol className="list-decimal space-y-2 pr-5 text-sm leading-relaxed text-muted-foreground">
              <li>اضغط على أيقونة القفل أو إعدادات الموقع بجانب عنوان الصفحة في المتصفح.</li>
              <li>اختر «الإشعارات» ثم اضبطها على «السماح».</li>
              <li>أعد تحميل الصفحة ثم اضغط زر «تفعيل الإشعارات» مجدداً.</li>
            </ol>
          </>
        )}

        {pushState === "in-frame" && (
          <>
            <DialogHeader>
              <DialogTitle>افتح التطبيق في نافذة مستقلة</DialogTitle>
              <DialogDescription>
                التطبيق معروض حالياً داخل إطار معاينة، والمتصفحات تمنع طلب إذن الإشعارات من داخل
                الإطارات. افتح التطبيق في نافذة أو تبويب مستقل ثم اضغط «تفعيل الإشعارات».
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                type="button"
                className="w-full"
                onClick={() => window.open(window.location.href, "_blank", "noopener,noreferrer")}
              >
                <ExternalLink className="ml-2 h-4 w-4" aria-hidden="true" />
                فتح التطبيق في نافذة جديدة
              </Button>
            </DialogFooter>
          </>
        )}

        {pushState === "needs-install" && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Smartphone className="h-5 w-5 text-primary" aria-hidden="true" />
                ثبّت التطبيق على الشاشة الرئيسية
              </DialogTitle>
              <DialogDescription>
                على أجهزة iPhone و iPad لا تعمل إشعارات الويب إلا بعد تثبيت التطبيق على الشاشة
                الرئيسية.
              </DialogDescription>
            </DialogHeader>
            <ol className="list-decimal space-y-2 pr-5 text-sm leading-relaxed text-muted-foreground">
              <li>اضغط زر المشاركة في متصفح Safari.</li>
              <li>اختر «إضافة إلى الشاشة الرئيسية».</li>
              <li>افتح التطبيق من الشاشة الرئيسية ثم اضغط «تفعيل الإشعارات».</li>
            </ol>
          </>
        )}

        {pushState === "unsupported" && (
          <>
            <DialogHeader>
              <DialogTitle>الإشعارات غير مدعومة في هذا المتصفح</DialogTitle>
              <DialogDescription>
                استخدم أحدث إصدار من Chrome أو Edge أو Safari، وتأكد من فتح التطبيق عبر HTTPS أو من
                خلال localhost.
              </DialogDescription>
            </DialogHeader>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function NotificationToggleButton() {
  const { context, guidanceOpen, setGuidanceOpen, activate, isEnabled } = useNotificationActivation()
  const { pushState, muted } = context

  const label =
    pushState === "loading"
      ? "الإشعارات"
      : pushState === "enabling"
        ? "جارٍ التفعيل"
        : isEnabled
          ? "الإشعارات مفعّلة"
          : pushState === "granted" && muted
            ? "تشغيل الإشعارات"
            : "تفعيل الإشعارات"

  const stateClass = isEnabled
    ? "border-primary/30 bg-primary/5 text-primary hover:bg-primary/10"
    : pushState === "default"
      ? "bg-accent text-accent-foreground shadow-sm hover:bg-accent/90"
      : pushState === "denied"
        ? "border-destructive/30 bg-destructive/5 text-destructive hover:bg-destructive/10"
        : "border-accent/40 bg-accent/10 text-accent-strong hover:bg-accent/15"

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant={pushState === "default" ? "default" : "outline"}
        onClick={() => void activate()}
        disabled={pushState === "loading" || pushState === "enabling"}
        aria-label={label}
        aria-pressed={isEnabled}
        title={label}
        className={`relative h-9 shrink-0 gap-1.5 rounded-full px-2.5 text-xs font-bold transition-colors ${stateClass}`}
      >
        {pushState === "loading" || pushState === "enabling" ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : isEnabled ? (
          <BellRing className="h-4 w-4" aria-hidden="true" />
        ) : pushState === "denied" || pushState === "unsupported" ? (
          <BellOff className="h-4 w-4" aria-hidden="true" />
        ) : (
          <BellRing className="h-4 w-4" aria-hidden="true" />
        )}
        <span className={pushState === "default" ? "hidden sm:inline" : "hidden lg:inline"}>{label}</span>
        {isEnabled && (
          <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
        )}
        {pushState === "default" && (
          <span
            className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-card"
            aria-hidden="true"
          />
        )}
      </Button>
      <NotificationGuidanceDialog open={guidanceOpen} onOpenChange={setGuidanceOpen} />
    </>
  )
}

function getBannerCopy(pushState: string) {
  switch (pushState) {
    case "denied":
      return {
        title: "الإشعارات محظورة من المتصفح",
        description: "اسمح بالإشعارات لهذا الموقع من إعدادات المتصفح ثم أعد المحاولة.",
        action: "طريقة التفعيل",
      }
    case "in-frame":
      return {
        title: "فعّل الإشعارات من نافذة مستقلة",
        description: "المعاينة داخل إطار تمنع طلب إذن الإشعارات. افتح التطبيق في نافذة جديدة ثم فعّلها.",
        action: "كيفية التفعيل",
      }
    case "needs-install":
      return {
        title: "ثبّت التطبيق لتفعيل الإشعارات",
        description: "على iPhone و iPad أضف التطبيق إلى الشاشة الرئيسية أولاً ثم فعّل الإشعارات من هناك.",
        action: "طريقة التثبيت",
      }
    case "unsupported":
      return {
        title: "الإشعارات غير مدعومة في هذا المتصفح",
        description: "استخدم أحدث إصدار من Chrome أو Edge أو Safari لتفعيل الإشعارات الفورية.",
        action: "تفاصيل",
      }
    default:
      return {
        title: "فعّل إشعارات الطلبيات والحوالات",
        description: "اضغط لطلب إذن المتصفح واستلام إشعارات فورية عند كل حدث جديد.",
        action: "تفعيل الإشعارات",
      }
  }
}

export function NotificationActivationBanner() {
  const { context, guidanceOpen, setGuidanceOpen, activate, isEnabled } = useNotificationActivation()
  const { pushState } = context

  if (pushState === "loading" || pushState === "enabling" || pushState === "granted" || isEnabled) {
    return null
  }

  const copy = getBannerCopy(pushState)

  return (
    <>
      <section
        aria-label="تفعيل الإشعارات"
        className="mb-4 flex flex-col gap-3 rounded-xl border border-accent/30 bg-accent/5 p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent-strong">
            <BellRing className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-foreground">{copy.title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{copy.description}</p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => void activate()}
          className="h-9 shrink-0 gap-1.5 rounded-full px-4 text-xs font-bold"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {copy.action}
        </Button>
      </section>
      <NotificationGuidanceDialog open={guidanceOpen} onOpenChange={setGuidanceOpen} />
    </>
  )
}
