"use client"

import type React from "react"
import { useEffect, useRef, useState } from "react"
import { useSWRConfig } from "swr"
import { toast } from "sonner"
import { ImagePlus, Loader2, Trash2, Waves } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import {
  createDefaultDraftHighlights,
  DRAFT_HIGHLIGHT_DESCRIPTION_MAX_LENGTH,
  DRAFT_HIGHLIGHT_IMAGE_FOLDER,
  DRAFT_HIGHLIGHT_KINDS,
  DRAFT_HIGHLIGHT_SLOTS,
  DRAFT_HIGHLIGHTS_SWR_KEY,
  fetchDraftHighlights,
  saveDraftHighlights,
  type DraftHighlightCard,
  type DraftHighlightKind,
  type DraftHighlightSlotId,
} from "@/lib/draft-highlights"
import { useLanguage } from "@/lib/language-context"
import {
  buildOrderImagePath,
  createOrderImageKey,
  deleteOrderImageByPath,
  getOrderImagePathFromUrl,
  getOrderImageUploadErrorMessage,
  uploadOrderImage,
} from "@/lib/order-image-upload"
import { DraftHighlightTile } from "@/components/sales-rep/draft-highlight-cards"
import {
  DRAFT_HIGHLIGHT_ICONS,
  DRAFT_HIGHLIGHT_KIND_LABEL_KEYS,
  DRAFT_HIGHLIGHT_KIND_OPTION_KEYS,
} from "@/components/sales-rep/draft-highlight-visuals"

interface DraftHighlightSettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function DraftHighlightSettingsDialog({ open, onOpenChange }: DraftHighlightSettingsDialogProps) {
  const { t, language } = useLanguage()
  const { mutate } = useSWRConfig()
  const [cards, setCards] = useState<DraftHighlightCard[]>(createDefaultDraftHighlights)
  const [savedImages, setSavedImages] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploadingCardId, setUploadingCardId] = useState<DraftHighlightSlotId | null>(null)
  const fileInputRefs = useRef<Partial<Record<DraftHighlightSlotId, HTMLInputElement | null>>>({})

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setLoading(true)
    fetchDraftHighlights()
      .then((loaded) => {
        if (cancelled) return
        setCards(loaded)
        setSavedImages(Object.fromEntries(loaded.map((card) => [card.id, card.imageUrl])))
      })
      .catch((error) => {
        console.error("[v0] Error loading draft highlights:", error)
        if (!cancelled) toast.error(t("draftHighlights.loadError"))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const updateCard = (id: DraftHighlightSlotId, patch: Partial<DraftHighlightCard>) => {
    setCards((previous) =>
      previous.map((card) => {
        if (card.id === id) return { ...card, ...patch }
        // Only one card is ever active: activating a card hides the others.
        return patch.active === true ? { ...card, active: false } : card
      }),
    )
  }

  const handleImageSelect = async (id: DraftHighlightSlotId, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error(t("draftHighlights.invalidImage"))
      return
    }
    setUploadingCardId(id)
    try {
      const path = buildOrderImagePath(DRAFT_HIGHLIGHT_IMAGE_FOLDER, createOrderImageKey(`highlight-${id}`))
      const imageUrl = await uploadOrderImage(file, path)
      updateCard(id, { imageUrl })
    } catch (error) {
      console.error("[v0] Error uploading draft highlight image:", error)
      toast.error(getOrderImageUploadErrorMessage(error))
    } finally {
      setUploadingCardId(null)
    }
  }

  const handleSave = async () => {
    if (saving) return
    setSaving(true)
    try {
      const normalized = await saveDraftHighlights(cards)
      await mutate(DRAFT_HIGHLIGHTS_SWR_KEY, normalized, { revalidate: false })

      const stalePaths = normalized
        .map((card) => {
          const previousUrl = savedImages[card.id]
          if (!previousUrl || previousUrl === card.imageUrl) return null
          return getOrderImagePathFromUrl(previousUrl)
        })
        .filter((path): path is string => Boolean(path))
      await Promise.all(stalePaths.map((path) => deleteOrderImageByPath(path).catch(() => undefined)))

      toast.success(t("draftHighlights.saved"))
      onOpenChange(false)
    } catch (error) {
      console.error("[v0] Error saving draft highlights:", error)
      toast.error(t("draftHighlights.saveError"))
    } finally {
      setSaving(false)
    }
  }

  const isBusy = saving || uploadingCardId !== null

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!saving) onOpenChange(next)
      }}
    >
      <DialogContent
        className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl"
        dir={language === "ar" ? "rtl" : "ltr"}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary">
              <Waves className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            </span>
            {t("draftHighlights.admin.title")}
          </DialogTitle>
          <DialogDescription className="text-pretty leading-relaxed">
            {t("draftHighlights.admin.description")}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm font-semibold text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            {t("draftHighlights.admin.loading")}
          </div>
        ) : (
          <div className="space-y-3">
            {DRAFT_HIGHLIGHT_SLOTS.map((slot, index) => {
              const card = cards.find((item) => item.id === slot.id)
              if (!card) return null
              const FixedIcon = slot.fixedKind ? DRAFT_HIGHLIGHT_ICONS[slot.fixedKind] : null
              return (
                <div
                  key={slot.id}
                  className={cn(
                    "rounded-2xl border border-border bg-card p-3 transition-colors sm:p-4",
                    !card.active && "border-dashed bg-muted/30",
                  )}
                >
                  <div className="flex gap-3">
                    <div className={cn("w-[68px] shrink-0 sm:w-28", !card.active && "opacity-60")}>
                      <DraftHighlightTile card={card} />
                    </div>
                    <div className="min-w-0 flex-1 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-muted-foreground">
                            {t("draftHighlights.admin.slot")} {index + 1}
                          </span>
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                              card.active
                                ? "bg-primary/10 text-primary"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            {card.active
                              ? t("draftHighlights.admin.badgeActive")
                              : t("draftHighlights.admin.badgeInactive")}
                          </span>
                        </div>
                        {slot.fixedKind && FixedIcon ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-[11px] font-extrabold text-secondary-foreground">
                            <FixedIcon className="h-3.5 w-3.5" aria-hidden="true" />
                            {t(DRAFT_HIGHLIGHT_KIND_LABEL_KEYS[slot.fixedKind])} · {t("draftHighlights.admin.fixedType")}
                          </span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Label
                              htmlFor={`draft-highlight-kind-${slot.id}`}
                              className="text-xs font-bold text-muted-foreground"
                            >
                              {t("draftHighlights.admin.type")}
                            </Label>
                            <Select
                              value={card.kind}
                              onValueChange={(value) => updateCard(slot.id, { kind: value as DraftHighlightKind })}
                            >
                              <SelectTrigger
                                id={`draft-highlight-kind-${slot.id}`}
                                size="sm"
                                className="w-36"
                                disabled={isBusy}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {DRAFT_HIGHLIGHT_KINDS.map((kind) => (
                                  <SelectItem key={kind} value={kind}>
                                    {t(DRAFT_HIGHLIGHT_KIND_OPTION_KEYS[kind])}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <Label
                          htmlFor={`draft-highlight-description-${slot.id}`}
                          className="text-xs font-bold text-muted-foreground"
                        >
                          {t("draftHighlights.admin.descriptionLabel")}
                        </Label>
                        <Textarea
                          id={`draft-highlight-description-${slot.id}`}
                          value={card.description}
                          onChange={(event) =>
                            updateCard(slot.id, {
                              description: event.target.value.slice(0, DRAFT_HIGHLIGHT_DESCRIPTION_MAX_LENGTH),
                            })
                          }
                          placeholder={t("draftHighlights.admin.descriptionPlaceholder")}
                          maxLength={DRAFT_HIGHLIGHT_DESCRIPTION_MAX_LENGTH}
                          rows={3}
                          disabled={isBusy}
                          className="min-h-[84px] resize-y text-sm leading-relaxed"
                        />
                        <p className="numeric text-end text-[11px] font-semibold text-muted-foreground">
                          {card.description.length}/{DRAFT_HIGHLIGHT_DESCRIPTION_MAX_LENGTH}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={(element) => {
                            fileInputRefs.current[slot.id] = element
                          }}
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(event) => handleImageSelect(slot.id, event)}
                          disabled={isBusy}
                          aria-label={`${t("draftHighlights.admin.uploadImage")} — ${t("draftHighlights.admin.slot")} ${index + 1}`}
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => fileInputRefs.current[slot.id]?.click()}
                        >
                          {uploadingCardId === slot.id ? (
                            <Loader2 className="me-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <ImagePlus className="me-1.5 h-4 w-4" aria-hidden="true" />
                          )}
                          {card.imageUrl
                            ? t("draftHighlights.admin.replaceImage")
                            : t("draftHighlights.admin.uploadImage")}
                        </Button>
                        {card.imageUrl && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            disabled={isBusy}
                            onClick={() => updateCard(slot.id, { imageUrl: "" })}
                          >
                            <Trash2 className="me-1.5 h-4 w-4" aria-hidden="true" />
                            {t("draftHighlights.admin.removeImage")}
                          </Button>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/40 px-3 py-2">
                        <Label
                          htmlFor={`draft-highlight-active-${slot.id}`}
                          className="cursor-pointer text-xs font-bold leading-relaxed text-foreground"
                        >
                          {card.active
                            ? t("draftHighlights.admin.active")
                            : t("draftHighlights.admin.inactive")}
                        </Label>
                        <Switch
                          id={`draft-highlight-active-${slot.id}`}
                          checked={card.active}
                          onCheckedChange={(checked) => updateCard(slot.id, { active: checked })}
                          disabled={isBusy}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            {t("button.cancel")}
          </Button>
          <Button type="button" onClick={handleSave} disabled={isBusy || loading}>
            {saving && <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" />}
            {saving ? t("draftHighlights.admin.saving") : t("draftHighlights.admin.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
