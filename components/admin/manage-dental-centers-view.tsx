"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import { Building2, Calendar, KeyRound, Loader2, MapPin, Pencil, Phone, Power, RefreshCw, Search, Trash2, User } from "lucide-react"
import { db, type User as CenterAccount } from "@/lib/database"
import { parseCenterProfile } from "@/lib/dental-center"
import { formatOrderDate } from "@/lib/format-date"
import { useLanguage } from "@/lib/language-context"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { CenterDeleteDialog } from "@/components/admin/center-delete-dialog"
import { CenterEditDialog } from "@/components/admin/center-edit-dialog"
import { CenterPasswordDialog } from "@/components/admin/center-password-dialog"
import { toast } from "sonner"

function CenterSkeleton() {
  return (
    <Card className="animate-pulse">
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-muted" />
          <div className="space-y-2">
            <div className="h-4 w-36 rounded bg-muted" />
            <div className="h-3 w-24 rounded bg-muted" />
          </div>
        </div>
        <div className="h-3 w-full rounded bg-muted" />
        <div className="h-3 w-2/3 rounded bg-muted" />
      </CardContent>
    </Card>
  )
}

export function ManageDentalCentersView() {
  const { t } = useLanguage()
  const [search, setSearch] = useState("")
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [editCenter, setEditCenter] = useState<CenterAccount | null>(null)
  const [passwordCenter, setPasswordCenter] = useState<CenterAccount | null>(null)
  const [deleteCenter, setDeleteCenter] = useState<CenterAccount | null>(null)

  const { data: centers = [], isLoading, isValidating, mutate } = useSWR(
    "admin-dental-centers",
    () => db.getDentalCenters(),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 30000,
      keepPreviousData: true,
    },
  )

  const filteredCenters = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return centers
    return centers.filter((center) => {
      const profile = parseCenterProfile(center.email)
      return [center.full_name, center.username, center.phone, profile.doctorName, profile.address, profile.location]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query))
    })
  }, [centers, search])

  const toggleCenter = async (center: CenterAccount) => {
    const nextActive = !center.is_active
    if (!nextActive && !window.confirm(t("center.suspendConfirm"))) return

    setTogglingId(center.id)
    const optimistic = centers.map((item) =>
      item.id === center.id ? { ...item, is_active: nextActive } : item,
    )
    mutate(optimistic, false)

    try {
      const success = await db.setDentalCenterActive(center.id, nextActive)
      if (!success) throw new Error("status update failed")
      toast.success(nextActive ? t("center.activateSuccess") : t("center.suspendSuccess"))
      await mutate()
    } catch (error) {
      console.error("[v0] Error toggling dental center:", error)
      mutate()
      toast.error(t("center.statusUpdateError"))
    } finally {
      setTogglingId(null)
    }
  }

  if (isLoading && centers.length === 0) {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-bold">{t("center.adminTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("center.adminDescription")}</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {[1, 2, 3].map((index) => (
            <CenterSkeleton key={index} />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">{t("center.adminTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("center.adminDescription")}</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => mutate()} disabled={isValidating}>
          <RefreshCw className={`ml-2 h-4 w-4 ${isValidating ? "animate-spin" : ""}`} aria-hidden="true" />
          {t("center.refresh")}
        </Button>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("center.searchPlaceholder")}
          aria-label={t("center.searchPlaceholder")}
          className="bg-card pr-9"
        />
      </div>

      {centers.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Building2 className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-muted-foreground">{t("center.noCenters")}</p>
          </CardContent>
        </Card>
      ) : filteredCenters.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm font-semibold text-muted-foreground">
            {t("center.noResults")}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filteredCenters.map((center) => {
            const profile = parseCenterProfile(center.email)
            const isActive = center.is_active
            const locationIsLink = /^https?:\/\//i.test(profile.location)
            const busy = togglingId === center.id

            return (
              <Card key={center.id} className="overflow-hidden">
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
                        <Building2 className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-extrabold text-foreground" dir="auto">
                          {center.full_name}
                        </h3>
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                          <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{profile.doctorName || t("center.notProvided")}</span>
                        </p>
                      </div>
                    </div>
                    <Badge variant={isActive ? "default" : "secondary"}>
                      {isActive ? t("center.active") : t("center.suspended")}
                    </Badge>
                  </div>

                  <dl className="space-y-2 rounded-xl bg-secondary/40 p-3 text-sm">
                    <div className="flex items-start gap-2">
                      <Phone className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <dt className="sr-only">{t("center.phoneLabel")}</dt>
                      <dd className="numeric min-w-0 font-semibold" dir="ltr">
                        {center.phone || center.username ? (
                          <a href={`tel:${center.phone || center.username}`} className="hover:text-primary hover:underline">
                            {center.phone || center.username}
                          </a>
                        ) : (
                          t("center.notProvided")
                        )}
                      </dd>
                    </div>
                    <div className="flex items-start gap-2">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <dt className="sr-only">{t("center.addressLabel")}</dt>
                      <dd className="min-w-0 flex-1 break-words font-medium text-foreground" dir="auto">
                        {profile.address || t("center.notProvided")}
                      </dd>
                    </div>
                    <div className="flex items-start gap-2">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <dt className="sr-only">{t("center.location")}</dt>
                      <dd className="min-w-0 flex-1 break-words font-medium text-foreground" dir="auto">
                        {profile.location ? (
                          locationIsLink ? (
                            <a
                              href={profile.location}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary underline underline-offset-2"
                            >
                              {profile.location}
                            </a>
                          ) : (
                            profile.location
                          )
                        ) : (
                          t("center.notProvided")
                        )}
                      </dd>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <dt>{t("center.registeredAt")}:</dt>
                      <dd className="numeric font-semibold">
                        {center.created_at ? formatOrderDate(center.created_at) : t("center.notProvided")}
                      </dd>
                    </div>
                  </dl>

                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-auto min-h-9 whitespace-normal px-2 py-2 text-center leading-tight"
                      onClick={() => setEditCenter(center)}
                      disabled={busy}
                    >
                      <Pencil className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      {t("center.edit")}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-auto min-h-9 whitespace-normal px-2 py-2 text-center leading-tight"
                      onClick={() => setPasswordCenter(center)}
                      disabled={busy}
                    >
                      <KeyRound className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      {t("center.resetPassword")}
                    </Button>
                    <Button
                      type="button"
                      variant={isActive ? "outline" : "default"}
                      size="sm"
                      className={
                        isActive
                          ? "h-auto min-h-9 whitespace-normal border-destructive/30 px-2 py-2 text-center leading-tight text-destructive hover:bg-destructive/10"
                          : "h-auto min-h-9 whitespace-normal px-2 py-2 text-center leading-tight"
                      }
                      onClick={() => toggleCenter(center)}
                      disabled={busy}
                    >
                      {busy ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                      ) : (
                        <Power className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      {isActive ? t("center.suspend") : t("center.activate")}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-auto min-h-9 whitespace-normal border-destructive/30 px-2 py-2 text-center leading-tight text-destructive hover:bg-destructive/10"
                      onClick={() => setDeleteCenter(center)}
                      disabled={busy}
                    >
                      <Trash2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      {t("center.deletePermanent")}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <CenterEditDialog
        center={editCenter}
        open={Boolean(editCenter)}
        onOpenChange={(open) => {
          if (!open) setEditCenter(null)
        }}
        onSaved={() => mutate()}
      />
      <CenterPasswordDialog
        center={passwordCenter}
        open={Boolean(passwordCenter)}
        onOpenChange={(open) => {
          if (!open) setPasswordCenter(null)
        }}
      />
      <CenterDeleteDialog
        center={deleteCenter}
        open={Boolean(deleteCenter)}
        onOpenChange={(open) => {
          if (!open) setDeleteCenter(null)
        }}
        onDeleted={() => mutate()}
      />
    </div>
  )
}
