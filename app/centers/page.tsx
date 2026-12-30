import type { Metadata } from "next"
import { CentersPortal } from "@/components/centers/centers-portal"

export const metadata: Metadata = {
  title: "Foramen | بوابة مراكز الأسنان",
  description:
    "بوابة مراكز الأسنان من Foramen: كتالوج Foramen الكامل بالمجموعات والأصناف، وصل حديثاً، قريباً، العروض والإشعارات المهمة، مع تحميل الكتالوج بصيغة PDF مباشرة.",
}

/**
 * Public, direct-open dental centers portal. It reads only public draft/catalog
 * content and never exposes orders, users, or admin data; the orders page at "/"
 * keeps its own login check.
 */
export default function DentalCentersPortalPage() {
  return <CentersPortal />
}
