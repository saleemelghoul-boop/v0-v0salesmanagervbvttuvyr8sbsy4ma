/**
 * Downloads the individual item photos from foramen.es, trims empty margins,
 * flattens them on white and writes 420x420 WebP icons to public/images/foramen-items.
 *
 * Only items listed in MANIFEST are fetched. Entries are added after matching the
 * catalog code + name against the official product page (REFERENCIA field).
 *
 * Usage: node scripts/sync-foramen-item-images.mjs [--only=code1,code2] [--force]
 */
import { execFileSync } from "node:child_process"
import { mkdirSync, writeFileSync, existsSync } from "node:fs"
import path from "node:path"

const OUTPUT_DIR = path.resolve(process.cwd(), "public/images/foramen-items")
const ICON_SIZE = 420
const CONTENT_SIZE = 368

const MANIFEST = [
  // Toothbrushes
  {
    code: "525-526",
    name: "Professional T.B.",
    source: "https://foramen.es/wp-content/uploads/2023/08/Diseno-sin-titulo-33.png",
    page: "https://foramen.es/es/productos/cepillos/cepillos-de-adulto/foramen-profesional/",
  },
  {
    code: "528-529",
    name: "Dual Total Action T.B.",
    source: "https://foramen.es/wp-content/uploads/2023/08/Diseno-sin-titulo-25.png",
    page: "https://foramen.es/es/productos/cepillos/cepillos-de-adulto/foramen-dual/",
  },
  {
    code: "555-556",
    name: "Expert Pro T.B.",
    source: "https://foramen.es/wp-content/uploads/2023/08/Diseno-sin-titulo-28.png",
    page: "https://foramen.es/es/productos/cepillos/cepillos-de-adulto/expert-pro/",
  },
  {
    code: "570-571",
    name: "Expert 3 T.B.",
    source: "https://foramen.es/wp-content/uploads/2023/08/Diseno-sin-titulo-27.png",
    page: "https://foramen.es/es/productos/cepillos/cepillos-de-adulto/foramen-expert-3/",
  },
  {
    code: "567-568",
    name: "F-6 Maxi T.B.",
    source: "https://foramen.es/wp-content/uploads/2023/08/CepilloF6Maxi.png",
    page: "https://foramen.es/es/productos/cepillos/cepillos-de-adulto/foramen-f6maxi/",
  },
  {
    code: "553",
    name: "Junior Flavor T.B.",
    source: "https://foramen.es/wp-content/uploads/2023/10/Diseno-sin-titulo-38.png",
    page: "https://foramen.es/es/productos/cepillos/foramen-junior-aromas/",
  },
  // Prosthesis
  {
    code: "418",
    name: "Adhesive Cream for Dentures",
    source: "https://foramen.es/wp-content/uploads/2023/09/fix.png",
    page: "https://foramen.es/es/productos/protesis/crema-adhesiva-para-dentaduras-postizas-foramen-fix/",
  },
  {
    code: "420",
    name: "Denture Bath Case (Box)",
    source: "https://foramen.es/wp-content/uploads/2023/09/box.png",
    page: "https://foramen.es/es/productos/protesis/box-limpieza-dentaduras-postizas/",
  },
  {
    code: "599",
    name: "Denture Brush",
    source: "https://foramen.es/wp-content/uploads/2023/09/cep.png",
    page: "https://foramen.es/es/productos/protesis/cepillo-limpieza-protesis-dentales/",
  },
  // Gingival
  {
    code: "019",
    name: "Chlorhexidine M.W. 0.12% 250 ml",
    source: "https://foramen.es/wp-content/uploads/2023/09/EB_Clorhex_PH-2026.webp",
    page: "https://foramen.es/es/productos/especialidades-clinicas/colutorios/enjuague-bucal-clorhexidina/",
  },
  {
    code: "365",
    name: "Pharma Gingival T.P.",
    source: "https://foramen.es/wp-content/uploads/2025/01/365_GD_Gingival.webp",
    page: "https://foramen.es/es/productos/especialidades-clinicas/dentifrico-farmacia/dentifrico-gingival/",
  },
  {
    code: "334",
    name: "Chlorhexidine Gel 30 ml",
    source: "https://foramen.es/wp-content/uploads/2025/01/334_GD_Clorhex.webp",
    page: "https://foramen.es/es/productos/especialidades-clinicas/dentifrico-farmacia/gel-clorhexidina/",
  },
  // Orthodontic
  {
    code: "359",
    name: "Orthodontic Dental Gel",
    source: "https://foramen.es/wp-content/uploads/2023/08/gel-dental-ortodoncia-foramen1.webp",
    page: "https://foramen.es/es/productos/especialidades-clinicas/dentifrico-farmacia/gel-dental-ortodoncia/",
  },
  {
    code: "047",
    name: "Orthodontic Care & Protection M.W. 500 ml",
    source: "https://foramen.es/wp-content/uploads/2023/09/EB_Ortho_PH-26.webp",
    page: "https://foramen.es/es/productos/especialidades-clinicas/enjuague-bucal-ortodoncia/",
  },
  {
    code: "472",
    name: "Orthodontic Dental Floss",
    source: "https://foramen.es/wp-content/uploads/2024/09/hilo-dental-ortodoncia.webp",
    page: "https://foramen.es/es/productos/especialidades-clinicas/sedas/hilo-dental-ortodoncias/",
  },
  {
    code: "454",
    name: "Dental Floss Threader",
    source: "https://foramen.es/wp-content/uploads/2023/12/Enhebs2.jpg",
    page: "https://foramen.es/es/productos/ortodoncia/enhebradores-dentales/",
  },
  {
    code: "455",
    name: "Orthodontic Wax",
    source: "https://foramen.es/wp-content/uploads/2023/12/cajitaWax.jpg",
    page: "https://foramen.es/es/productos/cera-ortodoncias/",
  },
  // Whitening
  {
    code: "302",
    name: "Whitening Dental Cream 75 ml",
    source: "https://foramen.es/wp-content/uploads/2023/08/Diseno-sin-titulo-2.png",
    page: "https://foramen.es/es/productos/dentifricos/crema-dental-blanqueadora/",
  },
  {
    code: "307",
    name: "Whitening 2 in 1 100 ml",
    source: "https://foramen.es/wp-content/uploads/2023/08/Diseno-sin-titulo-14.png",
    page: "https://foramen.es/es/productos/dentifricos/2en1-whitening/",
  },
  {
    code: "006",
    name: "Whitening M.W. 500 ml",
    source: "https://foramen.es/wp-content/uploads/2023/08/2.png",
    page: "https://foramen.es/es/productos/enjuagues/enjuague-bucal-whitening/",
  },
  {
    code: "577",
    name: "Whitening Filaments T.B.",
    source: "https://foramen.es/wp-content/uploads/2023/08/F-WhiteningBlister.jpg",
    page: "https://foramen.es/es/productos/cepillos/cepillos-de-adulto/foramen-whitening/",
  },
  {
    code: "464",
    name: "Whitening Pen",
    source: "https://foramen.es/wp-content/uploads/2025/08/Pincel2Blister.webp",
    page: "https://foramen.es/es/productos/blanqueamiento-dental/pincel-blanqueador-always-white/",
  },
  // Sensitive
  {
    code: "351",
    name: "Repair & Protect Dental Cream 75 ml",
    source: "https://foramen.es/wp-content/uploads/2023/08/1-1.png",
    page: "https://foramen.es/es/productos/dentifricos/crema-dentifrica-reparaprotege/",
  },
  {
    code: "303",
    name: "Sensitive & Whitening Dental Cream 75 ml",
    source: "https://foramen.es/wp-content/uploads/2023/08/303_CD_Sens.jpg",
    page: "https://foramen.es/es/productos/dentifricos/crema-dental-dientes-sensibles-blanqueador/",
  },
  {
    code: "017",
    name: "Sensitive M.W. 250 ml",
    source: "https://foramen.es/wp-content/uploads/2023/08/Diseno-sin-titulo-23.png",
    page: "https://foramen.es/es/productos/enjuagues/enjuague-bucal-sensitive/",
  },
  {
    code: "559",
    name: "Pharma Line Sensitive T.B.",
    source: "https://foramen.es/wp-content/uploads/2023/09/pharma-sensor-imagen.webp",
    page: "https://foramen.es/es/productos/especialidades-clinicas/linea-pharma/foramen-pharma-sensor/",
  },
  {
    code: "609",
    name: "Foramen Pharma Mini Sensor T.B.",
    source: "https://foramen.es/wp-content/uploads/2025/02/PharmaMINI-Sensor-blister.webp",
    page: "https://foramen.es/es/productos/especialidades-clinicas/pharma-mini/cepillo-sensor-ultrafino/",
  },
  {
    code: "126",
    name: "Bamboo Sensitive Natural T.B.",
    source: "https://foramen.es/wp-content/uploads/2023/08/CepBamboo_S.jpg",
    page: "https://foramen.es/es/productos/cepillos/cepillos-de-adulto/bamboo-charcoal/",
  },
  // Charcoal
  {
    code: "349",
    name: "Charcoal Dental Cream 75 ml",
    source: "https://foramen.es/wp-content/uploads/2025/09/349_CD_Charcoal.webp",
    page: "https://foramen.es/es/productos/dentifricos/dentifrico-charcoal/",
  },
  {
    code: "353",
    name: "Charcoal 2 in 1 100 ml",
    source: "https://foramen.es/wp-content/uploads/2023/08/Diseno-sin-titulo-12.png",
    page: "https://foramen.es/es/productos/dentifricos/2en1-charcoal/",
  },
  {
    code: "601",
    name: "Charcoal Filaments T.B.",
    source: "https://foramen.es/wp-content/uploads/2023/08/charcoal_2.png",
    page: "https://foramen.es/es/productos/cepillos/cepillos-de-adulto/foramen-charcoal/",
  },
  {
    code: "125",
    name: "Bamboo Charcoal Natural T.B.",
    source: "https://foramen.es/wp-content/uploads/2023/08/Blister_CH.jpg",
    page: "https://foramen.es/es/productos/cepillos/cepillos-de-adulto/bamboo-charcoal/",
  },
  // Herbal
  {
    code: "319",
    name: "Herbal Aloe Dental Cream 75 ml",
    source: "https://foramen.es/wp-content/uploads/2023/08/1-3.png",
    page: "https://foramen.es/es/productos/dentifricos/crema-dental-herbal-aloe/",
  },
  {
    code: "009",
    name: "Herbal Aloe M.W. 500 ml",
    source: "https://foramen.es/wp-content/uploads/2023/08/Diseno-sin-titulo-16.png",
    page: "https://foramen.es/es/productos/enjuagues/enjuague-bucal-herbal-aloe/",
  },
  {
    code: "325",
    name: "Herbal Aloe 2 in 1 100 ml",
    source: "https://foramen.es/wp-content/uploads/2023/08/Diseno-sin-titulo-11.png",
    page: "https://foramen.es/es/productos/dentifricos/2en1-herbal-aloe/",
  },
  {
    code: "569-591",
    name: "Dual Flex Tip (Soft, Medium) T.B.",
    source: "https://foramen.es/wp-content/uploads/2023/08/Diseno-sin-titulo-26.png",
    page: "https://foramen.es/es/productos/cepillos/cepillos-de-adulto/foramen-dual-flexi-tip/",
  },
]

const args = process.argv.slice(2)
const onlyArg = args.find((arg) => arg.startsWith("--only="))
const only = onlyArg ? new Set(onlyArg.slice("--only=".length).split(",")) : null
const force = args.includes("--force")

const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36"

async function download(url) {
  const response = await fetch(url, { headers: { "User-Agent": UA } })
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`)
  return Buffer.from(await response.arrayBuffer())
}

function probeSize(file) {
  const out = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=width,height",
      "-of",
      "csv=p=0",
      file,
    ],
    { encoding: "utf8" },
  ).trim()
  const [width, height] = out.split(",").map(Number)
  return { width, height }
}

/** Returns the bounding box of the product pixels in source coordinates. */
function contentBounds(file, width, height) {
  const raw = execFileSync(
    "ffmpeg",
    ["-v", "error", "-i", file, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
    { maxBuffer: width * height * 5 + 1024 * 1024 },
  )

  let transparentPixels = 0
  for (let i = 3; i < raw.length; i += 4) if (raw[i] < 250) transparentPixels += 1
  const useAlpha = transparentPixels > width * height * 0.02

  const diffFromWhite = (offset) =>
    Math.max(
      255 - raw[offset],
      255 - raw[offset + 1],
      255 - raw[offset + 2],
    )

  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4
      const isContent = useAlpha ? raw[offset + 3] > 12 : diffFromWhite(offset) > 14
      if (!isContent) continue
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
  }

  if (maxX < 0) throw new Error(`No product pixels found in ${file}`)
  const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.02)
  return {
    x: Math.max(0, minX - pad),
    y: Math.max(0, minY - pad),
    width: Math.min(width, maxX - minX + 1 + pad * 2),
    height: Math.min(height, maxY - minY + 1 + pad * 2),
  }
}

function renderIcon(sourceFile, outputFile, sourceWidth, sourceHeight) {
  const { x, y, width, height } = contentBounds(sourceFile, sourceWidth, sourceHeight)
  const filter = [
    `[0:v]format=rgba[fg]`,
    `color=white:s=${sourceWidth}x${sourceHeight}:c=white[bg]`,
    `[bg][fg]overlay=shortest=1:format=auto`,
    `crop=${width}:${height}:${x}:${y}`,
    `scale=${CONTENT_SIZE}:${CONTENT_SIZE}:force_original_aspect_ratio=decrease:flags=lanczos`,
    `pad=${ICON_SIZE}:${ICON_SIZE}:(ow-iw)/2:(oh-ih)/2:color=white`,
    `format=yuv420p`,
  ].join(",")

  execFileSync("ffmpeg", [
    "-y",
    "-v",
    "error",
    "-i",
    sourceFile,
    "-filter_complex",
    filter,
    "-frames:v",
    "1",
    "-c:v",
    "libwebp",
    "-quality",
    "86",
    "-compression_level",
    "6",
    "-preset",
    "picture",
    outputFile,
  ])
}

mkdirSync(OUTPUT_DIR, { recursive: true })

for (const item of MANIFEST) {
  if (only && !only.has(item.code)) continue
  const outputFile = path.join(OUTPUT_DIR, `${item.code}.webp`)
  if (existsSync(outputFile) && !force) {
    console.log(`skip  ${item.code} (exists)`)
    continue
  }

  const extension = path.extname(new URL(item.source).pathname) || ".png"
  const sourceFile = `/tmp/foramen-item-${item.code}${extension}`
  const bytes = await download(item.source)
  writeFileSync(sourceFile, bytes)
  const { width, height } = probeSize(sourceFile)
  renderIcon(sourceFile, outputFile, width, height)
  console.log(`ok    ${item.code}  ${item.name}  (${width}x${height} -> ${ICON_SIZE}px)`)
}
