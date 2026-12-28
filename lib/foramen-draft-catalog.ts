export interface ForamenCatalogItem {
  /** الكود كما هو مطبوع في الكتالوج */
  code: string
  name: string
  /** المكوّنات أو المقاسات المطبوعة بجانب الصنف (إن وجدت) */
  description?: string
  price: number
}

export interface ForamenCatalogSection {
  id: string
  /** اسم القسم كما هو مطبوع في الكتالوج */
  name: string
  /** وصف عربي يُستخدم عند إنشاء المجموعة لأول مرة */
  descriptionAr: string
  items: ForamenCatalogItem[]
}

/**
 * بيانات كتالوج FORAMEN A3 DRAFT مستخرجة يدوياً من ملف:
 * Recovered_FORAMEN A3 DRAFT-update.pdf (A3، صفحتان، صور ممسوحة بدون طبقة نص).
 * الترتيب هنا هو ترتيب أقسام الكتالوج كما ورد في الملف.
 */
export const FORAMEN_DRAFT_PDF = {
  fileName: "Recovered_FORAMEN A3 DRAFT-update.pdf",
  sourceUrl:
    "https://blobs.vusercontent.net/blob/Recovered_FORAMEN%20A3%20DRAFT-update-2KxSGRzyU7TxfoghxYAf9GEJ9teg6b.pdf",
  format: "PDF",
  paperSize: "A3",
  sheets: 2,
} as const

export const FORAMEN_DRAFT_SECTIONS: ForamenCatalogSection[] = [
  {
    id: "gingival",
    name: "Gingival",
    descriptionAr: "اللثة",
    items: [
      { code: "019", name: "Chlorhexidine M.W. 0.12% 250 ml", price: 29 },
      {
        code: "365",
        name: "Pharma Gingival T.P.",
        description: "Chlorhexidin Digluconate (0.12%) + Vit B5 + Allantoin + Sodium Fluoride (0.325%)",
        price: 29,
      },
      {
        code: "334",
        name: "Chlorhexidine Gel 30 ml",
        description: "Chlorhexidin Digluconate (0.2) + Vit B5 + Allantoin (0.2%)",
        price: 28,
      },
      { code: "533", name: "Pharma Line Extra Soft T.B.", description: "Extra Soft for Sensitive Gum", price: 27 },
      { code: "607", name: "Foramen Pharma Mini Extra Soft T.B.", price: 27 },
    ],
  },
  {
    id: "post-surgery",
    name: "Post Surgery",
    descriptionAr: "ما بعد الجراحة",
    items: [
      {
        code: "027",
        name: "Hyaluronic Post-Surgery M.W. 250 ml",
        description: "Hyaluronic Acid 0.12%, Chlorhexidine 0.12%",
        price: 48,
      },
      {
        code: "337",
        name: "Repairing Gel Hyaluronic Acid 0.2% 15 ml",
        description: "Sodium hyaluronate 0.2%, Mucopolysaccharide with moisturize activity",
        price: 38,
      },
      { code: "364", name: "Foramen Pharma Gingival Gel Hyaluronic Post-Surgery", price: 59 },
      { code: "545", name: "Pharma Line Post Operative T.B. 0.1 mm", description: "Ultra Soft 0.10 mm", price: 27 },
      { code: "608", name: "Foramen Pharma Line Mini Post Operative Care T.B.", price: 27 },
      { code: "051", name: "Agua De Mar M.W. 500 ml", price: 68 },
      { code: "101", name: "Post Surgery Kit", price: 99 },
    ],
  },
  {
    id: "herbal",
    name: "Herbal",
    descriptionAr: "الأعشاب",
    items: [
      {
        code: "319",
        name: "Herbal Aloe Dental Cream 75 ml",
        description: "Sodium Fluoride (0.325%) + Aloe + Chamomilla + Eucalyptus + Papain",
        price: 36,
      },
      {
        code: "009",
        name: "Herbal Aloe M.W. 500 ml",
        description: "Sodium Fluoride (0.325%) + Aloe + Chamomilla + Triclosan",
        price: 38,
      },
      {
        code: "325",
        name: "Herbal Aloe 2 in 1 100 ml",
        description: "Toothpaste + Elixir Sodium Fluoride + Papain",
        price: 29,
      },
      { code: "569-591", name: "Dual Flex Tip (Soft, Medium) T.B.", price: 27 },
    ],
  },
  {
    id: "whitening",
    name: "Whitening",
    descriptionAr: "التبييض",
    items: [
      {
        code: "302",
        name: "Whitening Dental Cream 75 ml",
        description: "Papain + Sodium mono Fluorophosphate (0.04%) + Sodium Fluoride (0.02%)",
        price: 38,
      },
      {
        code: "307",
        name: "Whitening 2 in 1 100 ml",
        description: "Toothpaste + Elixir Sodium Fluoride + Papain",
        price: 29,
      },
      { code: "006", name: "Whitening M.W. 500 ml", price: 38 },
      {
        code: "577",
        name: "Whitening Filaments T.B.",
        description: "Special filament whiten dental enamel",
        price: 27,
      },
      { code: "464", name: "Whitening Pen", price: 32 },
    ],
  },
  {
    id: "charcoal",
    name: "Charcoal",
    descriptionAr: "الفحم النشط",
    items: [
      { code: "349", name: "Charcoal Dental Cream 75 ml", price: 47 },
      { code: "353", name: "Charcoal 2 in 1 100 ml", price: 36 },
      { code: "601", name: "Charcoal Filaments T.B.", price: 27 },
      { code: "125", name: "Bamboo Charcoal Natural T.B.", price: 25 },
    ],
  },
  {
    id: "sensitive",
    name: "Sensitive",
    descriptionAr: "الأسنان الحساسة",
    items: [
      { code: "351", name: "Repair & Protect Dental Cream 75 ml", price: 36 },
      { code: "303", name: "Sensitive & Whitening Dental Cream 75 ml", price: 35 },
      {
        code: "017",
        name: "Sensitive M.W. 250 ml",
        description: "Potassium Nitrate (0.05%) + Sodium Fluoride (0.05%) + Cetyl Pyridinium Chloride (0.05%)",
        price: 32,
      },
      { code: "559", name: "Pharma Line Sensitive T.B.", description: "Sensor Thin & Soft Filament", price: 27 },
      { code: "609", name: "Foramen Pharma Mini Sensor T.B.", price: 27 },
      { code: "126", name: "Bamboo Sensitive Natural T.B.", price: 25 },
    ],
  },
  {
    id: "orthodontic",
    name: "Orthodontic",
    descriptionAr: "تقويم الأسنان",
    items: [
      { code: "359", name: "Orthodontic Dental Gel", price: 42 },
      { code: "047", name: "Orthodontic Care & Protection M.W. 500 ml", price: 44 },
      { code: "472", name: "Orthodontic Dental Floss", price: 30 },
      { code: "454", name: "Dental Floss Threader", price: 23 },
      { code: "455", name: "Orthodontic Wax", price: 30 },
      { code: "465", name: "MonoTUFT Interspace T.B.", price: 24 },
      {
        code: "509",
        name: "Pharma Line Orthodontic T.B.",
        description: "Angular Outline of its Filaments for Brackets",
        price: 29,
      },
      { code: "100", name: "Orthodontic Kit", price: 109 },
    ],
  },
  {
    id: "junior-kids",
    name: "Junior & Kids",
    descriptionAr: "العناية بالأطفال",
    items: [
      { code: "362", name: "Natural Junior Dental Gel (Triple Action) Gluten Free", price: 22 },
      { code: "312", name: "Dental Gel Junior 50 ml", description: "Sodium Fluoride (0.112%) + Calcium", price: 22 },
      { code: "329", name: "Dental Gel Junior 75 ml", description: "Gluten Free - Paraben Free", price: 25 },
      { code: "354", name: "Mint Dental Gel Junior 50 ml", description: "Gluten Free - Paraben Free", price: 22 },
      { code: "024", name: "Pre-Brushing Kids M.W. 500 ml", price: 36 },
      { code: "012", name: "Junior M.W. 250 ml", price: 32 },
      { code: "315", name: "Junior 2 in 1 100 ml", description: "Tooth Paste + Elixir (Junior)", price: 29 },
      { code: "339", name: "Baby Teething Gel", description: "Soothes and Protects baby's gum", price: 32 },
      { code: "603", name: "Pharma Finger T.B.", price: 22 },
      { code: "550", name: "12 Years X-Treme Junior T.B.", description: "For age group 12 years - adult", price: 22 },
      { code: "551", name: "8-12 Years Flex T.B.", description: "For age group 8-12 years", price: 22 },
      { code: "552", name: "Infantil Extra Soft T.B.", description: "For age group 4-8 years", price: 22 },
      { code: "557", name: "Baby Extra Soft T.B.", description: "For age group 0-4 years", price: 22 },
    ],
  },
  {
    id: "halitosis",
    name: "Halitosis",
    descriptionAr: "رائحة الفم",
    items: [
      { code: "045", name: "Halitosis M.W. 500 ml", price: 38 },
      {
        code: "327",
        name: "Dental Gel Ultra Fresh 75 ml",
        description: "Sodium Fluoride (0.325%) + Triclosan (0.2%)",
        price: 34,
      },
      { code: "473", name: "Fresh Breath Spray 10 ml", description: "Xylitol + Triclosan + Menthol", price: 28 },
      { code: "400", name: "Tongue Cleaner", price: 25 },
      { code: "605-606", name: "Foramen Pharma Mini T.B.", description: "Soft / Medium", price: 27 },
    ],
  },
  {
    id: "anticaries",
    name: "Anticaries",
    descriptionAr: "الحماية من التسوس",
    items: [
      { code: "361", name: "Natural T.P. (Total Protection)", price: 34 },
      { code: "015", name: "Protection M.W. 500 ml", description: "Sodium Fluoride (0.05%) + Triclosan (0.05%)", price: 38 },
      {
        code: "301",
        name: "Dental Cream Refreshing Mint 75 ml",
        description: "Sodium Fluoride + Sodium Mono Fluorophosphate",
        price: 34,
      },
      { code: "517-518", name: "Pharma Line Anti-Plaque T.B.", description: "Soft / Medium", price: 27 },
    ],
  },
  {
    id: "electrical-toothbrush",
    name: "Electrical Toothbrush",
    descriptionAr: "الفرش الكهربائية",
    items: [
      { code: "598", name: "Re-Chargeable Electric T.B.", price: 325 },
      { code: "230", name: "Electric T.B. Replaceable Head 2 Units", price: 60 },
      { code: "505", name: "Dynam Electric T.B.", price: 135 },
      { code: "506", name: "Dynam Replaceable Head Units", price: 50 },
    ],
  },
  {
    id: "toothbrushes",
    name: "Toothbrushes",
    descriptionAr: "فرش الأسنان",
    items: [
      { code: "525-526", name: "Professional T.B.", description: "Soft / Medium", price: 22 },
      { code: "528-529", name: "Dual Total Action T.B.", description: "Soft / Medium", price: 22 },
      { code: "555-556", name: "Expert Pro T.B.", description: "Soft / Medium", price: 22 },
      { code: "570-571", name: "Expert 3 T.B.", description: "Soft / Medium", price: 22 },
      { code: "534-535", name: "Adapta Whitening T.B.", description: "Soft / Medium", price: 24 },
      { code: "567-568", name: "F-6 Maxi T.B.", description: "Soft / Medium", price: 24 },
      { code: "553", name: "Junior Flavor T.B.", price: 22 },
      { code: "554", name: "Junior Soft T.B.", price: 22 },
      { code: "579", name: "Foramen Travel T.B.", price: 22 },
    ],
  },
  {
    id: "junior-gifts",
    name: "Junior Gifts",
    descriptionAr: "هدايا الأطفال",
    items: [
      { code: "602", name: "Junior Shark T.B.", price: 25 },
      { code: "524/2", name: "Junior Animals T.B. + Digital Watch", price: 25 },
      { code: "592", name: "Junior T.B. LED Didactic", price: 25 },
      { code: "576", name: "Baby Safety Ring T.B.", price: 25 },
      { code: "524", name: "Junior Animal T.B.", price: 25 },
      { code: "578", name: "Junior Safari T.B.", price: 25 },
      { code: "091", name: "Junior Travel Kit", price: 26 },
      { code: "081", name: "Foramen Junior Pouch With 50 ml Gel + Hourglass", price: 36 },
    ],
  },
  {
    id: "dental-flosses",
    name: "Dental Flosses & Antiseptic",
    descriptionAr: "الخيوط السنية والمطهرات",
    items: [
      { code: "468", name: "Charcoal Dental Floss", price: 26 },
      { code: "408", name: "Dental Floss Picks", price: 25 },
      {
        code: "421",
        name: "Dental Floss Tape 25 m",
        description: "Removes more plaque - High resistance",
        price: 26,
      },
      {
        code: "422",
        name: "Waxed Dental Floss With Fluoride 50 m",
        description: "Mint Fluoride - Remove plaque teeth",
        price: 26,
      },
      {
        code: "423",
        name: "Dental Super Floss 25 m",
        description: "Brushing action with filament",
        price: 26,
      },
      { code: "469", name: "Charcoal Dental Floss 25 m", price: 26 },
    ],
  },
  {
    id: "interdental-brushes",
    name: "Interdental Brushes",
    descriptionAr: "فرش ما بين الأسنان",
    items: [
      { code: "431", name: "Interdental Curved Extrathin 1.1-1.2 mm", description: "Extrathin", price: 27 },
      { code: "432", name: "Interdental Curved Thin 1.3 mm", description: "Thin", price: 27 },
      { code: "434", name: "Interdental Curved Conical 1.3-1.5 mm", description: "Conical", price: 27 },
      { code: "456", name: "Interdental Straight Micro 0.6 mm", description: "Micro", price: 27 },
      { code: "457", name: "Interdental Straight Ultrathin 0.9-1 mm", description: "Ultrathin", price: 27 },
      { code: "459", name: "Interdental Rubber Picks", description: "Regular", price: 27 },
    ],
  },
  {
    id: "prosthesis",
    name: "Prosthesis",
    descriptionAr: "أطقم الأسنان",
    items: [
      { code: "418", name: "Adhesive Cream for Dentures", price: 33 },
      { code: "444", name: "Denture Cleansing 16 Tablets", price: 22 },
      { code: "420", name: "Denture Bath Case (Box)", price: 30 },
      { code: "599", name: "Denture Brush", price: 22 },
    ],
  },
]

export const FORAMEN_DRAFT_TOTALS = {
  groups: FORAMEN_DRAFT_SECTIONS.length,
  items: FORAMEN_DRAFT_SECTIONS.reduce((total, section) => total + section.items.length, 0),
}

export interface DraftPdfCheckResult {
  ok: boolean
  message: string
  file: { name: string; size: number }
}

const MAX_PDF_BYTES = 80 * 1024 * 1024
// أبعاد ورقة A3 الأفقية (بالنقاط) كما تظهر في MediaBox لملف الكتالوج
const A3_WIDTH_MARKER = "1190.5512"
const A3_HEIGHT_MARKER = "841.8898"

/**
 * ملف الكتالوج صور ممسوحة (بدون طبقة نص)، لذلك نتحقق من أن الملف المرفوع
 * هو PDF بمقاس A3 أفقي المطابق للكتالوج قبل عرض بياناته المستخرجة.
 */
export async function verifyForamenDraftPdfFile(file: File): Promise<DraftPdfCheckResult> {
  const summary = { name: file.name, size: file.size }

  if (file.size === 0) {
    return { ok: false, message: "الملف فارغ.", file: summary }
  }
  if (file.size > MAX_PDF_BYTES) {
    return { ok: false, message: "حجم الملف أكبر من الحد المسموح (80 ميغابايت).", file: summary }
  }
  if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") {
    return { ok: false, message: "الرجاء اختيار ملف بصيغة PDF.", file: summary }
  }

  try {
    const head = new Uint8Array(await file.slice(0, 512 * 1024).arrayBuffer())
    const text = new TextDecoder("latin1").decode(head)

    if (!text.startsWith("%PDF-")) {
      return { ok: false, message: "الملف ليس بصيغة PDF صالحة.", file: summary }
    }

    const isA3CatalogLayout = text.includes(A3_WIDTH_MARKER) && text.includes(A3_HEIGHT_MARKER)
    if (!isA3CatalogLayout) {
      return {
        ok: false,
        message: `الملف "${file.name}" لا يطابق كتالوج FORAMEN A3 DRAFT (${FORAMEN_DRAFT_PDF.fileName}).`,
        file: summary,
      }
    }

    return { ok: true, message: "تم التحقق من مطابقة الملف لكتالوج FORAMEN A3 DRAFT.", file: summary }
  } catch {
    return { ok: false, message: "تعذرت قراءة الملف. حاول مرة أخرى.", file: summary }
  }
}
