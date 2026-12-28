"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { db } from "@/lib/database"
import { useLanguage } from "@/lib/language-context"
import { RegisterCenterDialog } from "@/components/dental-center/register-center-dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Building2, Eye, EyeOff, Shield } from "lucide-react"

function BrandedFooter() {
  return (
    <footer className="mt-6 text-center text-xs text-muted-foreground">
      <p className="font-medium">Developed & Powered by: Salim Alghoul © 2026</p>
    </footer>
  )
}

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
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-0 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-accent/5 rounded-full blur-3xl" />
      </div>

      <Card className="w-full max-w-md shadow-2xl border-2 border-border relative z-10">
        <CardHeader className="space-y-4 text-center pb-8 pt-8">
          <div className="mx-auto w-20 h-20 bg-gradient-to-br from-primary to-primary/70 rounded-2xl flex items-center justify-center shadow-xl">
            <Shield className="w-10 h-10 text-white" strokeWidth={1.5} />
          </div>
          <div className="space-y-2">
            <h1 className="text-4xl font-bold text-foreground">triaq-jadid</h1>
            <p className="text-muted-foreground text-lg">نظام إدارة المبيعات</p>
          </div>
        </CardHeader>

        <CardContent className="space-y-6 pb-8">
          {success && (
            <div className="p-4 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-900 rounded-xl text-green-700 dark:text-green-300 text-center font-medium">
              {success}
            </div>
          )}

          {error && (
            <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-xl text-red-700 dark:text-red-300 text-center font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-3">
              <Label htmlFor="username" className="text-base font-semibold text-foreground">
                اسم المستخدم أو رقم الهاتف
              </Label>
              <Input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="أدخل اسم المستخدم أو رقم الهاتف"
                autoComplete="username"
                required
                disabled={loading}
                className="h-12 text-base bg-input border-2 border-border hover:border-primary/50 focus:border-primary transition-colors"
              />
            </div>

            <div className="space-y-3">
              <Label htmlFor="password" className="text-base font-semibold text-foreground">
                كلمة المرور
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="أدخل كلمة المرور"
                  required
                  disabled={loading}
                  className="h-12 text-base bg-input border-2 border-border hover:border-primary/50 focus:border-primary transition-colors pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  aria-label={showPassword ? "إخفاء كلمة المرور" : "عرض كلمة المرور"}
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" strokeWidth={1.5} />
                  ) : (
                    <Eye className="w-5 h-5" strokeWidth={1.5} />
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
                البقاء مسجلاً (Stay logged in)
              </Label>
            </div>

            <Button
              type="submit"
              className="w-full h-12 text-base font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg hover:shadow-xl transition-all duration-200"
              disabled={loading}
            >
              {loading ? "جاري تسجيل الدخول..." : "تسجيل الدخول"}
            </Button>
          </form>

          <div className="space-y-1.5 text-center">
            <button
              type="button"
              onClick={() => setShowCenterRegister(true)}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 rounded"
            >
              <Building2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              {t("login.centerRegister")}
            </button>
            <p className="text-xs leading-relaxed text-muted-foreground">{t("login.centerHint")}</p>
          </div>

          <div className="p-4 bg-secondary/50 dark:bg-secondary/30 border-2 border-border rounded-xl">
            <p className="text-sm text-center text-foreground font-semibold mb-3">بيانات الدخول الافتراضية</p>
            <div className="bg-card p-3 rounded-lg border border-border">
              <p className="text-center font-mono text-sm text-foreground">
                <span className="font-bold text-primary">admin</span>
                <span className="text-muted-foreground mx-2">/</span>
                <span className="font-bold text-primary">admin</span>
              </p>
            </div>
          </div>

          <BrandedFooter />
        </CardContent>
      </Card>

      <RegisterCenterDialog open={showCenterRegister} onOpenChange={setShowCenterRegister} />
    </div>
  )
}
