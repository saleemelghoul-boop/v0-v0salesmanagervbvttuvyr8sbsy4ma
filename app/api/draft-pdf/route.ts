import { FORAMEN_DRAFT_PDF } from "@/lib/foramen-draft-catalog"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 60

const DOWNLOAD_FILE_NAME = "Foramen-Draft-A3.pdf"

/** Streams the visual draft PDF with an attachment header so it downloads directly. */
export async function GET() {
  try {
    const upstream = await fetch(FORAMEN_DRAFT_PDF.sourceUrl, { cache: "no-store" })
    if (!upstream.ok || !upstream.body) {
      return new Response("Draft PDF is unavailable", { status: 502 })
    }
    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${DOWNLOAD_FILE_NAME}"`,
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch (error) {
    console.error("[v0] Error streaming draft PDF:", error)
    return new Response("Draft PDF is unavailable", { status: 502 })
  }
}
