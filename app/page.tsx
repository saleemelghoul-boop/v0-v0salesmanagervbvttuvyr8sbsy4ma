"use client"

import { Loader2 } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { isDentalCenterAccount } from "@/lib/dental-center"
import { ForamenLogo } from "@/components/brand/foramen-logo"
import { LoginScreen } from "@/components/login-screen"
import { AdminDashboard } from "@/components/admin-dashboard"
import { SalesRepDashboard } from "@/components/sales-rep-dashboard"
import { DentalCenterDashboard } from "@/components/dental-center-dashboard"
import { NotificationProvider } from "@/lib/notification-context"

export default function HomePage() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background">
        <ForamenLogo className="h-12 w-auto" priority />
        <span className="h-1 w-14 rounded-full bg-accent" aria-hidden="true" />
        <p className="flex items-center gap-2 text-sm font-semibold text-primary">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          جاري التحميل...
        </p>
      </div>
    )
  }

  if (!user) {
    return <LoginScreen />
  }

  if (isDentalCenterAccount(user)) {
    return <DentalCenterDashboard />
  }

  return (
    <NotificationProvider userId={user.id}>
      {user.role === "admin" ? <AdminDashboard /> : <SalesRepDashboard />}
    </NotificationProvider>
  )
}
