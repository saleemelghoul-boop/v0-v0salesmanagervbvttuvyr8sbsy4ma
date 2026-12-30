"use client"

import { useEffect, useState } from "react"
import { useSWRConfig } from "swr"
import { toast } from "sonner"
import { LayoutGrid, Loader2, PackageSearch, SlidersHorizontal } from "lucide-react"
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
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
import {
  createDefaultDraftPageContent,
  DRAFT_HIGHLIGHTS_SWR_KEY,
  fetchDraftPageContent,
  saveDraftPageContent,
  type DraftPageContent,
  type DraftPortalSettings,
} from "@/lib/draft-highlights"
import { useLanguage } from "@/lib/language-context"

interface PortalLayoutSettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface PortalToggleRowProps {
  id: string
  icon: typeof LayoutGrid
  checked: boolean
  disabled: boolean
  label: string
  hint: string
  shownLabel: string
  hiddenLabel: string
  onCheckedChange: (checked: boolean) => void
}

function PortalToggleRow({
  id,
  icon: Icon,
  checked,
  disabled,
  label,
  hint,
  shownLabel,
  hiddenLabel,
  onCheckedChange,
}: PortalToggleRowProps) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-4 rounded-2xl border border-border bg-card p-3 transition-colors sm:p-4",
        !checked && "border-dashed bg-muted/30",
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary ring-1 ring-brand-sky/35">
          <Icon className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <Label htmlFor={id} className="cursor-pointer text-sm font-extrabold text-foreground">
            {label}
          </Label>
          <p className="mt-1 text-pretty text-xs font-semibold leading-relaxed text-muted-foreground">
            {hint}
          </p>
          <p
            className={cn(
              "mt-1.5 text-[11px] font-extrabold",
              checked ? "text-accent-strong" : "text-muted-foreground",
            )}
          >
            {checked ? shownLabel : hiddenLabel}
          </p>
        </div>
      </div>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        className="mt-1 shrink-0"
      />
    </div>
  )
}

export function PortalLayoutSettingsDialog({ open, onOpenChange }: PortalLayoutSettingsDialogProps) {
  const { t, language } = useLanguage()
  const { mutate } = useSWRConfig()
  const [content, setContent] = useState<DraftPageContent>(createDefaultDraftPageContent)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setLoading(true)
    fetchDraftPageContent()
      .then((loaded) => {
        if (cancelled) return
        setContent(loaded)
      })
      .catch((error) => {
        console.error("[v0] Error loading portal layout settings:", error)
        if (!cancelled) toast.error(t("portalLayout.loadError"))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const updatePortal = (patch: Partial<DraftPortalSettings>) => {
    setContent((previous) => ({ ...previous, portal: { ...previous.portal, ...patch } }))
  }

  const handleSave = async () => {
    if (saving) return
    setSaving(true)
    try {
      const normalizedContent = await saveDraftPageContent(content)
      await mutate(DRAFT_HIGHLIGHTS_SWR_KEY, normalizedContent, { revalidate: false })
      toast.success(t("portalLayout.saved"))
      onOpenChange(false)
    } catch (error) {
      console.error("[v0] Error saving portal layout settings:", error)
      toast.error(t("portalLayout.saveError"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!saving) onOpenChange(next)
      }}
    >
      <DialogContent
        className="max-h-[92dvh] overflow-y-auto sm:max-w-xl"
        dir={language === "ar" ? "rtl" : "ltr"}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary">
              <SlidersHorizontal className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            </span>
            {t("portalLayout.admin.title")}
          </DialogTitle>
          <DialogDescription className="text-pretty leading-relaxed">
            {t("portalLayout.admin.description")}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm font-semibold text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            {t("portalLayout.admin.loading")}
          </div>
        ) : (
          <div className="space-y-3">
            <PortalToggleRow
              id="portal-show-products-card"
              icon={PackageSearch}
              checked={content.portal.showProductsCard}
              disabled={saving}
              label={t("portalLayout.admin.productsCard")}
              hint={t("portalLayout.admin.productsCardHint")}
              shownLabel={t("portalLayout.admin.shown")}
              hiddenLabel={t("portalLayout.admin.hidden")}
              onCheckedChange={(checked) => updatePortal({ showProductsCard: checked })}
            />
            <PortalToggleRow
              id="portal-show-future-zone"
              icon={LayoutGrid}
              checked={content.portal.showFutureZone}
              disabled={saving}
              label={t("portalLayout.admin.futureZone")}
              hint={t("portalLayout.admin.futureZoneHint")}
              shownLabel={t("portalLayout.admin.shown")}
              hiddenLabel={t("portalLayout.admin.hidden")}
              onCheckedChange={(checked) => updatePortal({ showFutureZone: checked })}
            />
            <p className="rounded-2xl border border-dashed border-border bg-muted/30 px-4 py-3 text-pretty text-xs font-semibold leading-relaxed text-muted-foreground">
              {t("portalLayout.admin.autoHideNote")}
            </p>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            {t("button.cancel")}
          </Button>
          <Button type="button" onClick={handleSave} disabled={saving || loading}>
            {saving && <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" />}
            {saving ? t("portalLayout.admin.saving") : t("portalLayout.admin.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
