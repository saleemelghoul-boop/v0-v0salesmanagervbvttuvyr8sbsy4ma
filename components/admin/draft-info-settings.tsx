"use client"

import type React from "react"
import { useEffect, useRef, useState } from "react"
import { useSWRConfig } from "swr"
import { toast } from "sonner"
import { Building2, Facebook, ImagePlus, Loader2, Plus, Stethoscope, Trash2, UserRound } from "lucide-react"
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
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import {
  createDefaultDraftPageContent,
  DRAFT_COMPANY_DESCRIPTION_MAX_LENGTH,
  DRAFT_COMPANY_IMAGE_FOLDER,
  DRAFT_COMPANY_NAME_MAX_LENGTH,
  DRAFT_DOCTOR_BIO_MAX_LENGTH,
  DRAFT_DOCTOR_IMAGE_FOLDER,
  DRAFT_DOCTOR_LIMIT,
  DRAFT_DOCTOR_NAME_MAX_LENGTH,
  DRAFT_DOCTOR_PHONE_MAX_LENGTH,
  DRAFT_DOCTOR_SPECIALTY_MAX_LENGTH,
  DRAFT_FACEBOOK_URL_MAX_LENGTH,
  DRAFT_HIGHLIGHTS_SWR_KEY,
  fetchDraftPageContent,
  normalizeFacebookUrl,
  saveDraftPageContent,
  type DraftDoctor,
  type DraftPageContent,
  type DraftPageInfo,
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

interface DraftInfoSettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const COMPANY_IMAGE_KEY = "company"

function collectInfoImageUrls(info: DraftPageInfo): string[] {
  return [info.company.imageUrl, ...info.doctors.map((doctor) => doctor.imageUrl)].filter(Boolean)
}

export function DraftInfoSettingsDialog({ open, onOpenChange }: DraftInfoSettingsDialogProps) {
  const { t, language } = useLanguage()
  const { mutate } = useSWRConfig()
  const [content, setContent] = useState<DraftPageContent>(createDefaultDraftPageContent)
  const [savedImageUrls, setSavedImageUrls] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploadingKey, setUploadingKey] = useState<string | null>(null)
  const [facebookError, setFacebookError] = useState("")
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({})

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setLoading(true)
    setFacebookError("")
    fetchDraftPageContent()
      .then((loaded) => {
        if (cancelled) return
        setContent(loaded)
        setSavedImageUrls(collectInfoImageUrls(loaded.info))
      })
      .catch((error) => {
        console.error("[v0] Error loading draft info settings:", error)
        if (!cancelled) toast.error(t("draftInfo.admin.loadError"))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const info = content.info

  const updateInfo = (updater: (current: DraftPageInfo) => DraftPageInfo) => {
    setContent((previous) => ({ ...previous, info: updater(previous.info) }))
  }

  const updateDoctor = (id: string, patch: Partial<DraftDoctor>) => {
    updateInfo((current) => ({
      ...current,
      doctors: current.doctors.map((doctor) => (doctor.id === id ? { ...doctor, ...patch } : doctor)),
    }))
  }

  const addDoctor = () => {
    if (info.doctors.length >= DRAFT_DOCTOR_LIMIT) return
    updateInfo((current) => ({
      ...current,
      doctors: [
        ...current.doctors,
        {
          id: createOrderImageKey("doctor"),
          name: "",
          specialty: "",
          phone: "",
          bio: "",
          imageUrl: "",
        },
      ],
    }))
  }

  const removeDoctor = (id: string) => {
    updateInfo((current) => ({
      ...current,
      doctors: current.doctors.filter((doctor) => doctor.id !== id),
    }))
  }

  const uploadInfoImage = async (file: File, folder: string, onUploaded: (url: string) => void) => {
    const path = buildOrderImagePath(folder, createOrderImageKey("draft-info"))
    const imageUrl = await uploadOrderImage(file, path)
    onUploaded(imageUrl)
  }

  const handleDoctorImageSelect = async (id: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error(t("draftInfo.admin.invalidImage"))
      return
    }
    setUploadingKey(`doctor:${id}`)
    try {
      await uploadInfoImage(file, DRAFT_DOCTOR_IMAGE_FOLDER, (imageUrl) => updateDoctor(id, { imageUrl }))
    } catch (error) {
      console.error("[v0] Error uploading doctor photo:", error)
      toast.error(getOrderImageUploadErrorMessage(error))
    } finally {
      setUploadingKey(null)
    }
  }

  const handleCompanyImageSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error(t("draftInfo.admin.invalidImage"))
      return
    }
    setUploadingKey(COMPANY_IMAGE_KEY)
    try {
      await uploadInfoImage(file, DRAFT_COMPANY_IMAGE_FOLDER, (imageUrl) =>
        updateInfo((current) => ({ ...current, company: { ...current.company, imageUrl } })),
      )
    } catch (error) {
      console.error("[v0] Error uploading company image:", error)
      toast.error(getOrderImageUploadErrorMessage(error))
    } finally {
      setUploadingKey(null)
    }
  }

  const handleSave = async () => {
    if (saving) return
    const facebookRaw = info.facebookUrl.trim()
    if (facebookRaw && !normalizeFacebookUrl(facebookRaw)) {
      setFacebookError(t("draftInfo.admin.facebookInvalid"))
      toast.error(t("draftInfo.admin.facebookInvalid"))
      return
    }
    setSaving(true)
    try {
      const cleaned: DraftPageContent = {
        cards: content.cards,
        notices: content.notices,
        portal: content.portal,
        info: {
          ...info,
          facebookUrl: facebookRaw,
          doctors: info.doctors.filter(
            (doctor) =>
              doctor.name.trim() ||
              doctor.specialty.trim() ||
              doctor.phone.trim() ||
              doctor.bio.trim() ||
              doctor.imageUrl,
          ),
        },
      }
      const normalizedContent = await saveDraftPageContent(cleaned)
      await mutate(DRAFT_HIGHLIGHTS_SWR_KEY, normalizedContent, { revalidate: false })

      const nextUrls = new Set(collectInfoImageUrls(normalizedContent.info))
      const stalePaths = savedImageUrls
        .filter((url) => !nextUrls.has(url))
        .map((url) => getOrderImagePathFromUrl(url))
        .filter((path): path is string => Boolean(path))
      await Promise.all(stalePaths.map((path) => deleteOrderImageByPath(path).catch(() => undefined)))

      toast.success(t("draftInfo.admin.saved"))
      onOpenChange(false)
    } catch (error) {
      console.error("[v0] Error saving draft info settings:", error)
      toast.error(t("draftInfo.admin.saveError"))
    } finally {
      setSaving(false)
    }
  }

  const isBusy = saving || uploadingKey !== null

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
              <Stethoscope className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            </span>
            {t("draftInfo.admin.title")}
          </DialogTitle>
          <DialogDescription className="text-pretty leading-relaxed">
            {t("draftInfo.admin.description")}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm font-semibold text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            {t("draftInfo.admin.loading")}
          </div>
        ) : (
          <div className="space-y-3">
            <section className="space-y-3 rounded-2xl border border-border bg-card p-3 sm:p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary">
                    <Stethoscope className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-foreground">
                      {t("draftInfo.admin.doctorsTitle")}
                    </h3>
                    <p className="text-[11px] font-medium leading-relaxed text-muted-foreground">
                      {t("draftInfo.admin.doctorsHint")}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={addDoctor}
                  disabled={isBusy || info.doctors.length >= DRAFT_DOCTOR_LIMIT}
                >
                  <Plus className="me-1.5 h-4 w-4" aria-hidden="true" />
                  {t("draftInfo.admin.addDoctor")}
                </Button>
              </div>

              {info.doctors.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border bg-muted/30 px-3 py-4 text-center text-xs font-semibold leading-relaxed text-muted-foreground">
                  {t("draftInfo.admin.emptyDoctors")}
                </p>
              ) : (
                <div className="space-y-3">
                  {info.doctors.map((doctor, index) => {
                    const photoInputKey = `doctor:${doctor.id}`
                    const uploadingPhoto = uploadingKey === photoInputKey
                    return (
                      <div
                        key={doctor.id}
                        className="space-y-3 rounded-xl border border-border bg-secondary/25 p-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border bg-brand-white text-primary/60">
                            {doctor.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={doctor.imageUrl}
                                alt={t("draftInfo.doctorPhotoAlt")}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <UserRound className="h-8 w-8" strokeWidth={1.75} aria-hidden="true" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-extrabold text-muted-foreground">
                                {t("draftInfo.admin.doctor")} {index + 1}
                              </span>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-8 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                onClick={() => removeDoctor(doctor.id)}
                                disabled={isBusy}
                                aria-label={`${t("draftInfo.admin.removeDoctor")} — ${doctor.name || index + 1}`}
                              >
                                <Trash2 className="me-1 h-3.5 w-3.5" aria-hidden="true" />
                                {t("button.delete")}
                              </Button>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <input
                                ref={(element) => {
                                  fileInputRefs.current[photoInputKey] = element
                                }}
                                type="file"
                                accept="image/*"
                                className="sr-only"
                                onChange={(event) => handleDoctorImageSelect(doctor.id, event)}
                                disabled={isBusy}
                                aria-label={`${t("draftInfo.admin.doctorPhoto")} — ${t("draftInfo.admin.doctor")} ${index + 1}`}
                              />
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-8"
                                disabled={isBusy}
                                onClick={() => fileInputRefs.current[photoInputKey]?.click()}
                              >
                                {uploadingPhoto ? (
                                  <Loader2 className="me-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                ) : (
                                  <ImagePlus className="me-1.5 h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                {doctor.imageUrl
                                  ? t("draftInfo.admin.replacePhoto")
                                  : t("draftInfo.admin.uploadPhoto")}
                              </Button>
                              {doctor.imageUrl && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  className="h-8 px-2 text-muted-foreground hover:text-destructive"
                                  disabled={isBusy}
                                  onClick={() => updateDoctor(doctor.id, { imageUrl: "" })}
                                >
                                  {t("draftInfo.admin.removePhoto")}
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div className="space-y-1">
                            <Label
                              htmlFor={`draft-doctor-name-${doctor.id}`}
                              className="text-xs font-bold text-muted-foreground"
                            >
                              {t("draftInfo.admin.doctorName")}
                            </Label>
                            <Input
                              id={`draft-doctor-name-${doctor.id}`}
                              value={doctor.name}
                              onChange={(event) =>
                                updateDoctor(doctor.id, {
                                  name: event.target.value.slice(0, DRAFT_DOCTOR_NAME_MAX_LENGTH),
                                })
                              }
                              placeholder={t("draftInfo.admin.doctorNamePlaceholder")}
                              maxLength={DRAFT_DOCTOR_NAME_MAX_LENGTH}
                              disabled={isBusy}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label
                              htmlFor={`draft-doctor-specialty-${doctor.id}`}
                              className="text-xs font-bold text-muted-foreground"
                            >
                              {t("draftInfo.admin.doctorSpecialty")}
                            </Label>
                            <Input
                              id={`draft-doctor-specialty-${doctor.id}`}
                              value={doctor.specialty}
                              onChange={(event) =>
                                updateDoctor(doctor.id, {
                                  specialty: event.target.value.slice(0, DRAFT_DOCTOR_SPECIALTY_MAX_LENGTH),
                                })
                              }
                              placeholder={t("draftInfo.admin.doctorSpecialtyPlaceholder")}
                              maxLength={DRAFT_DOCTOR_SPECIALTY_MAX_LENGTH}
                              disabled={isBusy}
                            />
                          </div>
                          <div className="space-y-1 sm:col-span-2">
                            <Label
                              htmlFor={`draft-doctor-phone-${doctor.id}`}
                              className="text-xs font-bold text-muted-foreground"
                            >
                              {t("draftInfo.admin.doctorPhone")}
                            </Label>
                            <Input
                              id={`draft-doctor-phone-${doctor.id}`}
                              value={doctor.phone}
                              onChange={(event) =>
                                updateDoctor(doctor.id, {
                                  phone: event.target.value.slice(0, DRAFT_DOCTOR_PHONE_MAX_LENGTH),
                                })
                              }
                              placeholder={t("draftInfo.admin.doctorPhonePlaceholder")}
                              maxLength={DRAFT_DOCTOR_PHONE_MAX_LENGTH}
                              inputMode="tel"
                              dir="ltr"
                              className="sm:max-w-xs"
                              disabled={isBusy}
                            />
                          </div>
                          <div className="space-y-1 sm:col-span-2">
                            <Label
                              htmlFor={`draft-doctor-bio-${doctor.id}`}
                              className="text-xs font-bold text-muted-foreground"
                            >
                              {t("draftInfo.admin.doctorBio")}
                            </Label>
                            <Textarea
                              id={`draft-doctor-bio-${doctor.id}`}
                              value={doctor.bio}
                              onChange={(event) =>
                                updateDoctor(doctor.id, {
                                  bio: event.target.value.slice(0, DRAFT_DOCTOR_BIO_MAX_LENGTH),
                                })
                              }
                              placeholder={t("draftInfo.admin.doctorBioPlaceholder")}
                              maxLength={DRAFT_DOCTOR_BIO_MAX_LENGTH}
                              rows={3}
                              disabled={isBusy}
                              className="min-h-[84px] resize-y text-sm leading-relaxed"
                            />
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>

            <section className="space-y-3 rounded-2xl border border-border bg-card p-3 sm:p-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary">
                  <Building2 className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-foreground">
                    {t("draftInfo.admin.companyTitle")}
                  </h3>
                  <p className="text-[11px] font-medium leading-relaxed text-muted-foreground">
                    {t("draftInfo.admin.companyHint")}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                <div className="flex h-24 w-full shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border bg-brand-white p-1.5 text-primary/60 sm:w-44">
                  {info.company.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={info.company.imageUrl}
                      alt={t("draftInfo.admin.companyImage")}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <Building2 className="h-8 w-8" strokeWidth={1.75} aria-hidden="true" />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    ref={(element) => {
                      fileInputRefs.current[COMPANY_IMAGE_KEY] = element
                    }}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={handleCompanyImageSelect}
                    disabled={isBusy}
                    aria-label={t("draftInfo.admin.companyImage")}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isBusy}
                    onClick={() => fileInputRefs.current[COMPANY_IMAGE_KEY]?.click()}
                  >
                    {uploadingKey === COMPANY_IMAGE_KEY ? (
                      <Loader2 className="me-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <ImagePlus className="me-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {info.company.imageUrl
                      ? t("draftInfo.admin.replacePhoto")
                      : t("draftInfo.admin.uploadPhoto")}
                  </Button>
                  {info.company.imageUrl && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-8 px-2 text-muted-foreground hover:text-destructive"
                      disabled={isBusy}
                      onClick={() =>
                        updateInfo((current) => ({
                          ...current,
                          company: { ...current.company, imageUrl: "" },
                        }))
                      }
                    >
                      {t("draftInfo.admin.removePhoto")}
                    </Button>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <Label
                  htmlFor="draft-company-name"
                  className="text-xs font-bold text-muted-foreground"
                >
                  {t("draftInfo.admin.companyName")}
                </Label>
                <Input
                  id="draft-company-name"
                  value={info.company.name}
                  onChange={(event) =>
                    updateInfo((current) => ({
                      ...current,
                      company: {
                        ...current.company,
                        name: event.target.value.slice(0, DRAFT_COMPANY_NAME_MAX_LENGTH),
                      },
                    }))
                  }
                  placeholder={t("draftInfo.admin.companyNamePlaceholder")}
                  maxLength={DRAFT_COMPANY_NAME_MAX_LENGTH}
                  disabled={isBusy}
                />
              </div>

              <div className="space-y-1">
                <Label
                  htmlFor="draft-company-description"
                  className="text-xs font-bold text-muted-foreground"
                >
                  {t("draftInfo.admin.companyDescription")}
                </Label>
                <Textarea
                  id="draft-company-description"
                  value={info.company.description}
                  onChange={(event) =>
                    updateInfo((current) => ({
                      ...current,
                      company: {
                        ...current.company,
                        description: event.target.value.slice(0, DRAFT_COMPANY_DESCRIPTION_MAX_LENGTH),
                      },
                    }))
                  }
                  placeholder={t("draftInfo.admin.companyDescriptionPlaceholder")}
                  maxLength={DRAFT_COMPANY_DESCRIPTION_MAX_LENGTH}
                  rows={4}
                  disabled={isBusy}
                  className="min-h-[108px] resize-y text-sm leading-relaxed"
                />
              </div>
            </section>

            <section className="space-y-3 rounded-2xl border border-border bg-card p-3 sm:p-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-secondary text-brand-facebook">
                  <Facebook className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-foreground">
                    {t("draftInfo.admin.facebookTitle")}
                  </h3>
                  <p className="text-[11px] font-medium leading-relaxed text-muted-foreground">
                    {t("draftInfo.admin.facebookHint")}
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                <Label
                  htmlFor="draft-facebook-url"
                  className="text-xs font-bold text-muted-foreground"
                >
                  {t("draftInfo.admin.facebookLabel")}
                </Label>
                <Input
                  id="draft-facebook-url"
                  value={info.facebookUrl}
                  onChange={(event) => {
                    setFacebookError("")
                    updateInfo((current) => ({
                      ...current,
                      facebookUrl: event.target.value.slice(0, DRAFT_FACEBOOK_URL_MAX_LENGTH),
                    }))
                  }}
                  placeholder={t("draftInfo.admin.facebookPlaceholder")}
                  maxLength={DRAFT_FACEBOOK_URL_MAX_LENGTH}
                  type="url"
                  inputMode="url"
                  dir="ltr"
                  aria-invalid={Boolean(facebookError)}
                  aria-describedby={facebookError ? "draft-facebook-url-error" : undefined}
                  className={cn(facebookError && "border-destructive focus-visible:ring-destructive/30")}
                  disabled={isBusy}
                />
                {facebookError && (
                  <p
                    id="draft-facebook-url-error"
                    role="alert"
                    className="text-[11px] font-bold text-destructive"
                  >
                    {facebookError}
                  </p>
                )}
              </div>
            </section>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            {t("button.cancel")}
          </Button>
          <Button type="button" onClick={handleSave} disabled={isBusy || loading}>
            {saving && <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" />}
            {saving ? t("draftInfo.admin.saving") : t("draftInfo.admin.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
