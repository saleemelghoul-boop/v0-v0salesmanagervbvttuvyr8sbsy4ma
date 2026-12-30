export interface RepOrderItemLine {
  id: string
  /** Item text as stored in the order without the leading bullet. */
  text: string
  /** Parsed trailing quantity, or null when the quantity is written inline (mixed brush variants). */
  quantity: number | null
}

export interface RepOrderContent {
  notes: string
  items: RepOrderItemLine[]
}

export const DRAFT_REFERENCE_BLOCK_TITLES = ["— مرجع الدرافت —", "— Draft Reference —"]

const BULLET = "•"
const QUANTITY_TAIL = / × (\d+)( — ([\d.]+) DL = [\d.]+ DL)?$/

export function parseRepOrderItemQuantity(text: string): number | null {
  const match = text.match(QUANTITY_TAIL)
  return match ? Number(match[1]) : null
}

export function parseRepOrderContent(raw?: string | null): RepOrderContent {
  const lines = (raw || "").split(/\r?\n/)
  const blockIndex = lines.findIndex((line) => DRAFT_REFERENCE_BLOCK_TITLES.includes(line.trim()))

  let noteLines: string[]
  let itemLines: string[]

  if (blockIndex >= 0) {
    noteLines = lines.slice(0, blockIndex)
    itemLines = lines.slice(blockIndex + 1).filter((line) => line.trim().startsWith(BULLET))
  } else {
    noteLines = []
    itemLines = []
    for (const line of lines) {
      if (line.trim().startsWith(BULLET)) itemLines.push(line)
      else noteLines.push(line)
    }
  }

  return {
    notes: noteLines.join("\n").trim(),
    items: itemLines
      .map((line, index) => {
        const text = line.trim().slice(BULLET.length).trim()
        return { id: `line-${index}`, text, quantity: parseRepOrderItemQuantity(text) }
      })
      .filter((item) => item.text.length > 0),
  }
}

export function getRepOrderItemLabel(text: string): string {
  return text.replace(QUANTITY_TAIL, "").trim()
}

export function setRepOrderItemQuantity(text: string, quantity: number): string {
  const nextQuantity = Math.min(9999, Math.max(1, Math.round(quantity)))
  const match = text.match(QUANTITY_TAIL)
  if (!match || match.index === undefined) return text

  const unitPrice = match[2] ? Number(match[3]) : null
  const priceTail =
    unitPrice !== null && Number.isFinite(unitPrice)
      ? ` — ${unitPrice.toFixed(2)} DL = ${(unitPrice * nextQuantity).toFixed(2)} DL`
      : ""

  return `${text.slice(0, match.index)} × ${nextQuantity}${priceTail}`
}

export function buildRepOrderText(notes: string, items: RepOrderItemLine[], blockTitle: string): string {
  const itemLines = items
    .map((item) => item.text.trim())
    .filter(Boolean)
    .map((text) => `${BULLET} ${text}`)

  const blocks: string[] = []
  const trimmedNotes = notes.trim()
  if (trimmedNotes) blocks.push(trimmedNotes)
  if (itemLines.length > 0) blocks.push([blockTitle, ...itemLines].join("\n"))

  return blocks.join("\n\n")
}
