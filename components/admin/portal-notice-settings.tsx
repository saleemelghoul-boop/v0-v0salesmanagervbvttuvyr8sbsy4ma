"use client"

import { useEffect, useState } from "react"
import { useSWRConfig } from "swr"
import { toast } from "sonner"
import { BellRing, Info, Loader2, Megaphone, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import {
  createDefaultDraftPageContent,
  DRAFT_HIGHLIGHTS_SWR_KEY,
  DRAFT_PORTAL_NOTICE_BODY_MAX_LENGTH,
  DRAFT_PORTAL_NOTICE_KINDS,
  DRAFT_PORTAL_NOTICE_LIMIT,
  DRAFT_PORTAL_NOTICE_TITLE_MAX_LENGTH,
  fetchDraftPageContent,
  saveDraftPageContent,
  type DraftPortalNotice,
  type DraftPortalNoticeKind,
  type DraftPageContent,
} from "@/lib/draft-highlights"
import { useLanguage } from "@/lib/language-context"

interface PortalNoticeSettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

let noticeSequence = 0
function createNoticeId() {
  noticeSequence += 1
  return `notice-${Date.now().toString(36)}-${noticeSequence}`
}

const NOTICE_KIND_ICONS: Record<DraftPortalNoticeKind, typeof BellRing> = {
  important: BellRing,
  info: Info,
}

export function PortalNoticeSettingsDialog({ open, onOpenChange }: PortalNoticeSettingsDialogProps) {
  const { t, language } = useLanguage()
  const { mutate } = useSWRConfig()
  const [content, setContent] = useState<DraftPageContent>(createDefaultDraftPageContent)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const notices = content.notices
  const canAddNotice = notices.length < DRAFT_PORTAL_NOTICE_LIMIT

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
        console.error("[v0] Error loading portal notices:", error)
        if (!cancelled) toast.error(t("portalNotices.loadError"))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const addNotice = () => {
    if (!canAddNotice) return
    setContent((previous) => ({
      ...previous,
      notices: [
        ...previous.notices,
        { id: createNoticeId(), kind: "important", title: "", body: "", active: true },
      ],
    }))
  }

  const updateNotice = (id: string, patch: Partial<DraftPortalNotice>) => {
    setContent((previous) => ({
      ...previous,
      notices: previous.notices.map((notice) => (notice.id === id ? { ...notice, ...patch } : notice)),
    }))
  }

  const removeNotice = (id: string) => {
    setContent((previous) => ({
      ...previous,
      notices: previous.notices.filter((notice) => notice.id !== id),
    }))
  }

  const handleSave = async () => {
    if (saving) return
    setSaving(true)
    try {
      const normalizedContent = await saveDraftPageContent(content)
      await mutate(DRAFT_HIGHLIGHTS_SWR_KEY, normalizedContent, { revalidate: false })
      toast.success(t("portalNotices.saved"))
      onOpenChange(false)
    } catch (error) {
      console.error("[v0] Error saving portal notices:", error)
      toast.error(t("portalNotices.saveError"))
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
        className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl"
        dir={language === "ar" ? "rtl" : "ltr"}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary">
              <Megaphone className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            </span>
            {t("portalNotices.admin.title")}
          </DialogTitle>
          <DialogDescription className="text-pretty leading-relaxed">
            {t("portalNotices.admin.description")}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm font-semibold text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            {t("portalNotices.admin.loading")}
          </div>
        ) : (
          <div className="space-y-3">
            {notices.length === 0 && (
              <p className="rounded-2xl border border-dashed border-border bg-muted/30 px-4 py-8 text-center text-sm font-semibold text-muted-foreground">
                {t("portalNotices.admin.empty")}
              </p>
            )}

            {notices.map((notice, index) => {
              const KindIcon = NOTICE_KIND_ICONS[notice.kind]
              return (
                <div
                  key={notice.id}
                  className={cn(
                    "rounded-2xl border border-border bg-card p-3 transition-colors sm:p-4",
                    !notice.active && "border-dashed bg-muted/30",
                  )}
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-extrabold text-muted-foreground">
                      <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-secondary text-primary">
                        <KindIcon className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
                      </span>
                      {t("portalNotices.admin.notice")} {index + 1}
                    </span>
                    <div className="flex items-center gap-2">
                      <Label
                        htmlFor={`portal-notice-kind-${notice.id}`}
                        className="text-xs font-bold text-muted-foreground"
                      >
                        {t("portalNotices.admin.kind")}
                      </Label>
                      <Select
                        value={notice.kind}
                        onValueChange={(value) =>
                          updateNotice(notice.id, { kind: value as DraftPortalNoticeKind })
                        }
                      >
                        <SelectTrigger
                          id={`portal-notice-kind-${notice.id}`}
                          size="sm"
                          className="w-36"
                          disabled={saving}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {DRAFT_PORTAL_NOTICE_KINDS.map((kind) => (
                            <SelectItem key={kind} value={kind}>
                              {t(`portalNotices.admin.kind.${kind}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label
                        htmlFor={`portal-notice-title-${notice.id}`}
                        className="text-xs font-bold text-muted-foreground"
                      >
                        {t("portalNotices.admin.titleLabel")}
                      </Label>
                      <Input
                        id={`portal-notice-title-${notice.id}`}
                        value={notice.title}
                        onChange={(event) =>
                          updateNotice(notice.id, {
                            title: event.target.value.slice(0, DRAFT_PORTAL_NOTICE_TITLE_MAX_LENGTH),
                          })
                        }
                        placeholder={t("portalNotices.admin.titlePlaceholder")}
                        maxLength={DRAFT_PORTAL_NOTICE_TITLE_MAX_LENGTH}
                        disabled={saving}
                        className="text-sm font-semibold"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label
                        htmlFor={`portal-notice-body-${notice.id}`}
                        className="text-xs font-bold text-muted-foreground"
                      >
                        {t("portalNotices.admin.bodyLabel")}
                      </Label>
                      <Textarea
                        id={`portal-notice-body-${notice.id}`}
                        value={notice.body}
                        onChange={(event) =>
                          updateNotice(notice.id, {
                            body: event.target.value.slice(0, DRAFT_PORTAL_NOTICE_BODY_MAX_LENGTH),
                          })
                        }
                        placeholder={t("portalNotices.admin.bodyPlaceholder")}
                        maxLength={DRAFT_PORTAL_NOTICE_BODY_MAX_LENGTH}
                        rows={3}
                        disabled={saving}
                        className="min-h-[84px] resize-y text-sm leading-relaxed"
                      />
                      <p className="numeric text-end text-[11px] font-semibold text-muted-foreground">
                        {notice.body.length}/{DRAFT_PORTAL_NOTICE_BODY_MAX_LENGTH}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 rounded-xl border border-border bg-secondary/40 px-3 py-2">
                        <Label
                          htmlFor={`portal-notice-active-${notice.id}`}
                          className="cursor-pointer text-xs font-bold leading-relaxed text-foreground"
                        >
                          {notice.active
                            ? t("portalNotices.admin.active")
                            : t("portalNotices.admin.inactive")}
                        </Label>
                        <Switch
                          id={`portal-notice-active-${notice.id}`}
                          checked={notice.active}
                          onCheckedChange={(checked) => updateNotice(notice.id, { active: checked })}
                          disabled={saving}
                        />
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => removeNotice(notice.id)}
                        disabled={saving}
                      >
                        <Trash2 className="me-1.5 h-4 w-4" aria-hidden="true" />
                        {t("portalNotices.admin.remove")}
                      </Button>
                    </div>
                  </div>
                </div>
              )
            })}

            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={addNotice}
              disabled={saving || !canAddNotice}
            >
              <Plus className="me-1.5 h-4 w-4" aria-hidden="true" />
              {t("portalNotices.admin.add")}
            </Button>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            {t("button.cancel")}
          </Button>
          <Button type="button" onClick={handleSave} disabled={saving || loading}>
            {saving && <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" />}
            {saving ? t("portalNotices.admin.saving") : t("portalNotices.admin.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
