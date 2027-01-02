"use client"

import { useEffect } from "react"
import { Loader2 } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { isDentalCenterAccount } from "@/lib/dental-center"
import { hasPortalOrigin } from "@/lib/history-navigation"
import { ForamenLogo } from "@/components/brand/foramen-logo"
import { LoginScreen } from "@/components/login-screen"
import { AdminDashboard } from "@/components/admin-dashboard"
import { SalesRepDashboard } from "@/components/sales-rep-dashboard"
import { MedicalRepManagerDashboard } from "@/components/medical-rep-manager-dashboard"
import { DentalCenterDashboard } from "@/components/dental-center-dashboard"
import { NotificationProvider } from "@/lib/notification-context"

function AppLoading() {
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

// Centers belong on the portal. The orders dashboard is only shown here when
// the visitor arrived from the portal's orders CTA, which marks that origin.
function CenterPortalRedirect() {
  useEffect(() => {
    window.location.replace("/centers")
  }, [])

  return <AppLoading />
}

export default function HomePage() {
  const { user, loading } = useAuth()

  if (loading) {
    return <AppLoading />
  }

  if (!user) {
    return <LoginScreen />
  }

  if (isDentalCenterAccount(user)) {
    return hasPortalOrigin() ? (
      <NotificationProvider userId={user.id}>
        <DentalCenterDashboard />
      </NotificationProvider>
    ) : (
      <CenterPortalRedirect />
    )
  }

  if (user.role === "medical_rep_manager") {
    return <MedicalRepManagerDashboard />
  }

  return (
    <NotificationProvider userId={user.id}>
      {user.role === "admin" ? <AdminDashboard /> : <SalesRepDashboard />}
    </NotificationProvider>
  )
}
