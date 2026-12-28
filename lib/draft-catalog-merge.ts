import type { Product, ProductGroup } from "@/lib/database"
import {
  FORAMEN_DRAFT_SECTIONS,
  type ForamenCatalogItem,
  type ForamenCatalogSection,
} from "@/lib/foramen-draft-catalog"

/**
 * مفاتيح المطابقة بين أقسام الكتالوج ومجموعات الدرافت الموجودة.
 * كل قسم يطابق مجموعة موجودة إذا تطابُع اسمها المُطبَّع مع أحد هذه المفاتيح،
 * وإلا تُنشأ له مجموعة جديدة باسم القسم كما هو في الكتالوج.
 */
const SECTION_GROUP_KEYS: Record<string, string[]> = {
  gingival: ["gingival", "gingival pharma"],
  "post-surgery": ["post surgery"],
  herbal: ["herbal"],
  whitening: ["whitening"],
  charcoal: ["charcoal"],
  sensitive: ["sensitive"],
  orthodontic: ["orthodontic"],
  "junior-kids": ["junior kids"],
  halitosis: ["halitosis"],
  anticaries: ["anticaries"],
  "electrical-toothbrush": ["electrical toothbrush", "electrical"],
  toothbrushes: ["toothbrushes", "toothbrush"],
  "junior-gifts": ["junior gifts", "junior gift"],
  "dental-flosses": ["dental flosses antiseptic", "dental flosses", "dental floss"],
  "interdental-brushes": ["interdental brushes", "interdental"],
  prosthesis: ["prosthesis", "prothesis"],
}

export type DraftPlanItemStatus = "new" | "existing"
export type DraftPlanGroupStatus = "new" | "merge"

export interface DraftImportPlanItem {
  key: string
  code: string
  name: string
  description: string
  price: number
  status: DraftPlanItemStatus
  existingProductName?: string
}

export interface DraftImportPlanGroup {
  sectionId: string
  name: string
  descriptionAr: string
  status: DraftPlanGroupStatus
  existingGroupId?: string
  existingGroupName?: string
  items: DraftImportPlanItem[]
}

export interface DraftImportPlanSummary {
  newGroups: number
  mergedGroups: number
  newItems: number
  existingItems: number
}

export function normalizeGroupName(name: string): string {
  return name
    .toLowerCase()
    .replace(/^\s*\d+\s*[.\-–)]\s*/, "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/&/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export function normalizeProductCode(code: string | null | undefined): string {
  return (code || "").toUpperCase().replace(/\s+/g, "").trim()
}

export function normalizeProductName(name: string | null | undefined): string {
  return (name || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function findMatchingGroup(
  section: ForamenCatalogSection,
  groups: ProductGroup[],
): ProductGroup | undefined {
  const candidates = new Set(
    [normalizeGroupName(section.name), ...(SECTION_GROUP_KEYS[section.id] || [])].map((key) =>
      normalizeGroupName(key),
    ),
  )
  return groups.find((group) => candidates.has(normalizeGroupName(group.name)))
}

function isSameCatalogItem(item: ForamenCatalogItem, product: Product): boolean {
  const itemCode = normalizeProductCode(item.code)
  const productCode = normalizeProductCode(product.code)
  if (itemCode && productCode && itemCode === productCode) return true
  return normalizeProductName(item.name) === normalizeProductName(product.name)
}

/**
 * يبني خطة استيراد/دمج للكتالوج مقابل بيانات الدرافت الحالية:
 * - القسم يُدمج مع مجموعة موجودة عند تطابق الاسم، أو يُنشأ له مجموعة جديدة.
 * - الصنف الموجود مسبقاً في نفس المجموعة (بنفس الكود أو الاسم) يُعلَّم "existing"
 *   ويُترك دون تعديل حفاظاً على أي تعديل يدوي.
 */
export function buildDraftImportPlan(
  groups: ProductGroup[],
  products: Product[],
  sections: ForamenCatalogSection[] = FORAMEN_DRAFT_SECTIONS,
): DraftImportPlanGroup[] {
  return sections.map((section) => {
    const matchedGroup = findMatchingGroup(section, groups)
    const groupProducts = matchedGroup
      ? products.filter((product) => product.group_id === matchedGroup.id)
      : []

    const items: DraftImportPlanItem[] = section.items.map((item, index) => {
      const existing = groupProducts.find((product) => isSameCatalogItem(item, product))
      return {
        key: `${section.id}|${item.code}|${index}`,
        code: item.code,
        name: item.name,
        description: item.description || "",
        price: item.price,
        status: existing ? "existing" : "new",
        existingProductName: existing?.name,
      }
    })

    return {
      sectionId: section.id,
      name: section.name,
      descriptionAr: section.descriptionAr,
      status: matchedGroup ? "merge" : "new",
      existingGroupId: matchedGroup?.id,
      existingGroupName: matchedGroup?.name,
      items,
    }
  })
}

export function summarizeDraftImportPlan(plan: DraftImportPlanGroup[]): DraftImportPlanSummary {
  return plan.reduce<DraftImportPlanSummary>(
    (summary, group) => {
      const newItems = group.items.filter((item) => item.status === "new").length
      const existingItems = group.items.length - newItems
      if (group.status === "new") summary.newGroups += 1
      else summary.mergedGroups += 1
      summary.newItems += newItems
      summary.existingItems += existingItems
      return summary
    },
    { newGroups: 0, mergedGroups: 0, newItems: 0, existingItems: 0 },
  )
}
