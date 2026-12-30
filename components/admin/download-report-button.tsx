"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { FileDown, Loader2 } from "lucide-react"
import { db } from "@/lib/database"
import { isDentalCenterAccount } from "@/lib/dental-center"
import { generateMonthlyReport } from "@/lib/pdf-generator"
import { useLanguage } from "@/lib/language-context"
import { useToast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"

export function DownloadReportButton({ className }: { className?: string }) {
  const [loading, setLoading] = useState(false)
  const { t } = useLanguage()
  const { toast } = useToast()

  const handleDownload = async () => {
    setLoading(true)
    try {
      const year = new Date().getFullYear()
      const users = await db.getUsers()
      const salesReps = users.filter((u) => u.role === "sales_rep" && !isDentalCenterAccount(u))

      const reportData = await Promise.all(
        salesReps.map(async (rep) => {
          const target = await db.getYearlyTarget(rep.username, year)
          const deductions = await db.getDeductions(rep.username, year)

          const targetAmount = Number(target?.yearly_target || target?.target_amount || 0)
          const totalDeducted = deductions.reduce((sum, d) => {
            const amount = Number(d.amount || d.deduction_amount || 0)
            return sum + (isNaN(amount) ? 0 : amount)
          }, 0)
          const remaining = targetAmount - totalDeducted

          return {
            name: rep.full_name,
            username: rep.username,
            target: targetAmount,
            deducted: totalDeducted,
            remaining: remaining,
            status: rep.is_active ? "Active" : "Disabled",
          }
        }),
      )

      await generateMonthlyReport(reportData, year, "/logo.png")
      toast({
        title: t("hub.downloadReportSuccess"),
        description: t("hub.downloadReportSuccessDescription"),
      })
    } catch (error) {
      console.error("[v0] Error generating report:", error)
      toast({
        title: t("hub.downloadReportError"),
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button
      type="button"
      onClick={handleDownload}
      disabled={loading}
      aria-label={t("hub.downloadReport")}
      className={cn("h-11 shrink-0 gap-2 rounded-xl px-4 text-sm font-bold has-[>svg]:px-4", className)}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <FileDown className="h-4 w-4" aria-hidden="true" />}
      <span>{loading ? t("hub.downloadReportLoading") : t("hub.downloadReport")}</span>
    </Button>
  )
}
