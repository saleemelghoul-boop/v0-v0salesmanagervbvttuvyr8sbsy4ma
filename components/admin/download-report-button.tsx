"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { FileDown, Loader2 } from "lucide-react"
import { db } from "@/lib/database"
import { isDentalCenterAccount } from "@/lib/dental-center"
import { generateMonthlyReport } from "@/lib/pdf-generator"

export function DownloadReportButton() {
  const [loading, setLoading] = useState(false)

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
    } catch (error) {
      console.error("[v0] Error generating report:", error)
      alert("Error generating report. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button
      onClick={handleDownload}
      disabled={loading}
      className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
      {loading ? "جاري التحميل..." : "تحميل التقرير"}
    </Button>
  )
}
