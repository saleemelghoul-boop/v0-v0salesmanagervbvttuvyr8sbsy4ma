import type React from "react"
import type { Metadata, Viewport } from "next"
import "./globals.css"
import { AuthProvider } from "@/lib/auth-context"
import { ThemeProvider } from "@/components/theme-provider"
import { LanguageProvider } from "@/lib/language-context"
import { ServiceWorkerRegistration } from "@/components/service-worker-registration"
import { ChunkLoadRecovery } from "@/components/chunk-load-recovery"
import { Toaster } from "sonner"
import { Toaster as ShadcnToaster } from "@/components/ui/toaster"

export const metadata: Metadata = {
  title: "Foramen | نظام إدارة المبيعات",
  description:
    "Foramen Oral Hygiene — نظام متكامل لإدارة المبيعات والطلبيات والمندوبين. Developed by Salim Alghoul.",
  generator: "v0.app",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Foramen",
  },
}

export const viewport: Viewport = {
  themeColor: "#292E81",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ar" dir="rtl" className="bg-background" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&family=Cairo:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <link rel="apple-touch-icon" href="/apple-icon.png" />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.addEventListener("beforeinstallprompt",function(event){event.preventDefault();window.__installPromptEvent=event;});`,
          }}
        />
        <meta name="apple-mobile-web-app-title" content="Foramen" />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <LanguageProvider>
            <AuthProvider>
              {children}
              <Toaster
                position="top-center"
                toastOptions={{
                  style: {
                    fontSize: "15px",
                    fontWeight: "600",
                    padding: "14px 20px",
                    borderRadius: "14px",
                    fontFamily: "var(--font-sans)",
                  },
                }}
                richColors
                expand
                visibleToasts={3}
              />
              <ShadcnToaster />
            </AuthProvider>
          </LanguageProvider>
        </ThemeProvider>
        <ServiceWorkerRegistration />
        <ChunkLoadRecovery />
      </body>
    </html>
  )
}
