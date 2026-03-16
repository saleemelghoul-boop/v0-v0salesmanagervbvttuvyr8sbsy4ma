"use client"

import { useAuth } from "@/lib/auth-context"
import { LoginScreen } from "@/components/login-screen"
import { AdminDashboard } from "@/components/admin-dashboard"
import { SalesRepDashboard } from "@/components/sales-rep-dashboard"
import { ExitConfirmation } from "@/components/exit-confirmation"

export default function HomePage() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-primary/10 via-secondary/10 to-primary/10">
        <p className="text-lg font-medium text-primary">جاري التحميل...</p>
      </div>
    )
  }

  if (!user) {
    return <LoginScreen />
  }

  return (
    <>
      <ExitConfirmation />
      {user.role === "admin" ? <AdminDashboard /> : <SalesRepDashboard />}
    </>
  )
}
