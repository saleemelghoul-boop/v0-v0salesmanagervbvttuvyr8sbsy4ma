"use client"

import { useEffect, useState } from "react"
import { db, type YearlyTarget, type TargetDeduction } from "@/lib/database"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Target, Gauge } from "lucide-react"
import { useLanguage } from "@/lib/language-context"

interface TargetSummaryProps {
  userId: string
}

export function TargetSummaryView({ userId }: TargetSummaryProps) {
  const [target, setTarget] = useState<YearlyTarget | null>(null)
  const [deductions, setDeductions] = useState<TargetDeduction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)
  const year = new Date().getFullYear()
  const { t } = useLanguage()

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!mounted) return

    let isMounted = true

    const loadTargetData = async () => {
      try {
        setError(null)
        const targetData = await db.getYearlyTarget(userId, year)

        if (isMounted) {
          setTarget(targetData)

          if (targetData) {
            const deductionsData = await db.getDeductions(userId, year)
            if (isMounted) {
              setDeductions(Array.isArray(deductionsData) ? deductionsData : [])
            }
          } else {
            if (isMounted) {
              setDeductions([])
            }
          }
        }
      } catch (error) {
        console.error("[v0] Error loading target data:", error)
        if (isMounted) {
          setError("Failed to load target data")
          setDeductions([])
        }
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    loadTargetData()

    return () => {
      isMounted = false
    }
  }, [userId, year, mounted])

  if (!mounted) {
    return null
  }

  if (loading) {
    return null
  }

  if (!target) {
    return (
      <Card className="mb-6 border-0 bg-gradient-to-br from-white via-amber-50/30 to-slate-50 dark:from-slate-900 dark:via-amber-950/20 dark:to-slate-800 shadow-lg rounded-2xl overflow-hidden hover:shadow-xl transition-all duration-300">
        <CardHeader className="pb-6">
          <CardTitle className="flex items-center gap-3 text-slate-900 dark:text-slate-100">
            <div className="p-3 bg-gradient-to-br from-amber-100 to-amber-50 dark:from-amber-900/40 dark:to-amber-800/20 rounded-xl shadow-sm">
              <Target className="h-6 w-6 text-amber-600 dark:text-amber-400" />
            </div>
            <span className="text-xl font-semibold">الهدف السنوي {year}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pb-8">
          <div className="space-y-4">
            {/* Premium empty state message */}
            <div className="text-center py-8">
              <div className="mb-4 inline-flex p-4 bg-amber-100/50 dark:bg-amber-900/20 rounded-full">
                <Target className="h-8 w-8 text-amber-600 dark:text-amber-400" />
              </div>
              <p className="text-base font-medium text-slate-700 dark:text-slate-300 mb-2">لم يتم تحديد الهدف بعد</p>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                سيقوم المسؤول بتحديد هدفك السنوي قريباً. بمجرد تحديده، ستتمكن من متابعة تقدمك في الوقت الحقيقي.
              </p>
            </div>

            {/* Premium grid placeholder showing what will appear */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-6 border-t border-slate-200 dark:border-slate-700">
              <div className="p-4 rounded-xl bg-gradient-to-br from-amber-50 to-amber-100/50 dark:from-amber-900/10 dark:to-amber-800/10 border border-amber-200/50 dark:border-amber-800/30 opacity-50">
                <div className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2 uppercase tracking-wide">
                  الهدف
                </div>
                <div className="text-2xl font-bold text-slate-400 dark:text-slate-500">$0.00</div>
              </div>
              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-50 to-emerald-100/50 dark:from-emerald-900/10 dark:to-emerald-800/10 border border-emerald-200/50 dark:border-emerald-800/30 opacity-50">
                <div className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2 uppercase tracking-wide">
                  المتبقي
                </div>
                <div className="text-2xl font-bold text-slate-400 dark:text-slate-500">$0.00</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  const targetAmount = Number(target.yearly_target || target.target_amount || 0)
  const totalDeducted = Math.max(
    0,
    deductions?.reduce((sum, d) => {
      const amount = Number(d.amount || d.deduction_amount || 0)
      return sum + (isNaN(amount) ? 0 : amount)
    }, 0) || 0,
  )
  const remaining = targetAmount - totalDeducted
  const percentage = targetAmount > 0 ? Math.min(100, (totalDeducted / targetAmount) * 100) : 0

  return (
    <Card className="mb-6 border-0 bg-gradient-to-br from-white to-slate-50 dark:from-slate-900 dark:to-slate-800 shadow-sm rounded-2xl overflow-hidden hover:shadow-md transition-shadow duration-300">
      <CardHeader className="pb-4 border-b border-slate-200 dark:border-slate-700">
        <CardTitle className="flex items-center gap-3 text-slate-900 dark:text-slate-100">
          <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
            <Target className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          </div>
          <span>ملخص الهدف السنوي {year}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        <div className="space-y-6">
          {/* Progress Bar */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">تقدم الخصومات</span>
              <span className="text-sm font-bold text-blue-600 dark:text-blue-400 numeric">
                {percentage.toFixed(1)}%
              </span>
            </div>
            <div className="h-2.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-blue-600 transition-all duration-500"
                style={{ width: `${isNaN(percentage) ? 0 : percentage}%` }}
              />
            </div>
          </div>

          {/* Stats Grid - Premium FinTech Style */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-gradient-to-br from-blue-50 to-blue-100/50 dark:from-blue-900/20 dark:to-blue-800/20 p-4 rounded-xl border border-blue-200 dark:border-blue-800/30 hover:shadow-sm transition-all duration-300">
              <div className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2 uppercase tracking-wide">
                الهدف
              </div>
              <div className="text-xl md:text-2xl font-bold text-blue-700 dark:text-blue-300 numeric">
                ${targetAmount.toFixed(2)}
              </div>
            </div>
            <div className="bg-gradient-to-br from-emerald-50 to-emerald-100/50 dark:from-emerald-900/20 dark:to-emerald-800/20 p-4 rounded-xl border border-emerald-200 dark:border-emerald-800/30 hover:shadow-sm transition-all duration-300">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 mb-2 uppercase tracking-wide">
                <Gauge className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                المتبقي
              </div>
              <div className="text-xl md:text-2xl font-bold text-emerald-600 dark:text-emerald-400 numeric">
                ${remaining.toFixed(2)}
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
