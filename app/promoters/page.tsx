import type { Metadata } from "next"
import { PromoterVisitPage } from "@/components/promoters/promoter-visit-page"

export const metadata: Metadata = {
  title: "زيارات مندوبي الدعاية | Foramen",
  description: "صفحة مستقلة لمندوبي الدعاية لتسجيل زياراتهم بالموقع والوقت ومشاركتها عبر الواتساب.",
  manifest: "/promoters-manifest.webmanifest",
  icons: {
    icon: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
}

export default function PromotersPage() {
  return <PromoterVisitPage />
}
