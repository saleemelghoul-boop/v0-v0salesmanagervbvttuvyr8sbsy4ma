import type { Metadata } from "next"
import { PromoterVisitPage } from "@/components/promoters/promoter-visit-page"

export const metadata: Metadata = {
  title: "زيارات مندوبي الدعاية | Foramen",
  description: "صفحة مستقلة لمندوبي الدعاية لتسجيل زياراتهم بالموقع والوقت ومشاركتها عبر الواتساب.",
  manifest: "/promoters-manifest.webmanifest",
}

const captureInstallPromptScript = `window.addEventListener("beforeinstallprompt", function (event) { event.preventDefault(); window.__promoterInstallPrompt = event; });`

export default function PromotersPage() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: captureInstallPromptScript }} />
      <PromoterVisitPage />
    </>
  )
}
