"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { db } from "@/lib/database"
import { useLanguage } from "@/lib/language-context"
import { RegisterCenterDialog } from "@/components/dental-center/register-center-dialog"
import { ForamenLogo } from "@/components/brand/foramen-logo"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  BarChart3,
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LockKeyhole,
  LogIn,
  PackageCheck,
  UserRound,
  Users,
} from "lucide-react"

function BrandedFooter() {
  return (
    <footer className="text-center text-xs text-muted-foreground">
      <p className="font-medium">Developed &amp; Powered by: Salim Alghoul © 2026</p>
    </footer>
  )
}

const highlights = [
  { icon: BarChart3, label: "متابعة الأداء والتارقت لحظياً" },
  { icon: Users, label: "إدارة المندوبين والعملاء" },
  { icon: PackageCheck, label: "طلبيات ومراكز أسنان منظمة" },
]

export function LoginScreen() {
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [showCenterRegister, setShowCenterRegister] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const { login, disabledError } = useAuth()
  const { t } = useLanguage()

  useEffect(() => {
    const init = async () => {
      try {
        await db.ensureDefaultAdmin()
      } catch (err) {}
    }
    init()
  }, [])

  useEffect(() => {
    if (disabledError) {
      setError(disabledError)
    }
  }, [disabledError])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")
    setSuccess("")

    try {
      const result = await login(username.trim(), password.trim(), { remember: rememberMe })

      if (result.ok) {
        setSuccess("تم تسجيل الدخول بنجاح!")
      } else {
        setError(result.error || "اسم المستخدم أو رقم الهاتف أو كلمة المرور غير صحيحة")
      }
    } catch (err: any) {
      setError(`خطأ: ${err.message || "حاول مرة أخرى"}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4 sm:p-6 lg:p-8">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-border bg-card shadow-2xl shadow-primary/10 lg:grid-cols-[1.05fr_1fr]">
        <aside className="relative hidden flex-col justify-between gap-10 overflow-hidden bg-gradient-to-br from-brand-navy to-brand-navy-deep p-10 lg:flex">
          <ForamenLogo className="h-14 w-auto" priority onDark />

          <div className="space-y-6">
            <div className="space-y-3">
              <h2 className="text-3xl font-bold leading-snug text-white text-balance">
                نظام متكامل لإدارة المبيعات
              </h2>
              <span className="block h-1.5 w-16 rounded-full bg-brand-cyan" aria-hidden="true" />
              <p className="max-w-sm text-sm leading-relaxed text-white/75">
                من الطلبية إلى التحصيل، تابع مندوبيك وعملاءك ومراكز الأسنان في مكان واحد.
              </p>
            </div>

            <ul className="space-y-3">
              {highlights.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-brand-cyan ring-1 ring-white/10">
                    <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <span className="text-sm font-medium text-white/85">{label}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs font-medium tracking-wide text-white/55" dir="ltr">
            Oral Hygiene • Since 1918
          </p>
        </aside>

        <section className="flex flex-col justify-center gap-6 px-6 py-10 sm:px-10 lg:px-12">
          <div className="space-y-2">
            <ForamenLogo className="mb-4 h-10 w-auto lg:hidden" priority />
            <p className="flex items-center gap-2 text-xs font-bold text-accent-strong">
              <span className="h-1.5 w-6 rounded-full bg-accent" aria-hidden="true" />
              نظام إدارة المبيعات
            </p>
            <h1 className="text-2xl font-bold sm:text-3xl">تسجيل الدخول</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              أدخل بيانات حسابك للوصول إلى لوحة المبيعات.
            </p>
          </div>

          {success && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center text-sm font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
            >
              {success}
            </div>
          )}

          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-center text-sm font-semibold text-destructive"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="username" className="text-sm font-semibold text-foreground">
                اسم المستخدم أو رقم الهاتف
              </Label>
              <div className="relative">
                <UserRound
                  className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <Input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="أدخل اسم المستخدم أو رقم الهاتف"
                  autoComplete="username"
                  required
                  disabled={loading}
                  className="h-12 pr-12 text-base"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm font-semibold text-foreground">
                كلمة المرور
              </Label>
              <div className="relative">
                <LockKeyhole
                  className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="أدخل كلمة المرور"
                  required
                  disabled={loading}
                  className="h-12 pl-12 pr-12 text-base"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute left-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                  aria-label={showPassword ? "إخفاء كلمة المرور" : "عرض كلمة المرور"}
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Eye className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Checkbox
                id="remember-me"
                checked={rememberMe}
                onCheckedChange={(checked) => setRememberMe(checked === true)}
                disabled={loading}
              />
              <Label htmlFor="remember-me" className="cursor-pointer text-sm font-semibold text-foreground">
                البقاء مسجلاً على هذا الجهاز
              </Label>
            </div>

            <Button type="submit" size="lg" className="h-12 w-full text-base font-bold" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  جاري تسجيل الدخول...
                </>
              ) : (
                <>
                  <LogIn className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                  تسجيل الدخول
                </>
              )}
            </Button>
          </form>

          <div className="rounded-2xl border border-border bg-secondary/40 p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-card text-accent-strong shadow-sm ring-1 ring-border">
                <Building2 className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-sm font-semibold text-foreground">هل تمثل مركز أسنان؟</p>
                <p className="text-xs leading-relaxed text-muted-foreground">{t("login.centerHint")}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowCenterRegister(true)}
              className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-primary/20 bg-card text-sm font-bold text-primary transition-colors hover:border-accent hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              <Building2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              {t("login.centerRegister")}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-border bg-muted/60 px-4 py-3">
            <span className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <KeyRound className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              بيانات الدخول الافتراضية
            </span>
            <p className="numeric font-mono text-sm font-bold text-primary">
              admin <span className="mx-1 text-muted-foreground">/</span> admin
            </p>
          </div>

          <BrandedFooter />
        </section>
      </div>

      <RegisterCenterDialog open={showCenterRegister} onOpenChange={setShowCenterRegister} />
    </main>
  )
}
