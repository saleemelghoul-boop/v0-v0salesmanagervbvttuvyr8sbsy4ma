import type { Metadata } from "next"
import { PromoterVisitPage } from "@/components/promoters/promoter-visit-page"

export const metadata: Metadata = {
  title: "زيارات مندوبي الدعاية | Foramen",
  description: "صفحة مستقلة لمندوبي الدعاية لتسجيل زياراتهم بالموقع والوقت ومشاركتها عبر الواتساب.",
}

export default function PromotersPage() {
  return <PromoterVisitPage />
}
