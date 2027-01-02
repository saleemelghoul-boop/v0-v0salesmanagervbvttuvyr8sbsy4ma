"use client"

import type React from "react"
import { useMemo, useState } from "react"
import useSWR from "swr"
import {
  Calendar,
  KeyRound,
  Loader2,
  Pencil,
  Phone,
  Plus,
  Power,
  RefreshCw,
  Search,
  Trash2,
  User,
  UserPlus,
  UserRound,
} from "lucide-react"
import { db, type User as RepAccount } from "@/lib/database"
import { isDentalCenterAccount } from "@/lib/dental-center"
import { formatOrderDate } from "@/lib/format-date"
import { hashPassword } from "@/lib/password"
import { isValidPhoneDigits, normalizePhone } from "@/lib/phone"
import { useLanguage } from "@/lib/language-context"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RepDeleteDialog } from "@/components/admin/rep-delete-dialog"
import { RepEditDialog } from "@/components/admin/rep-edit-dialog"
import { RepPasswordDialog } from "@/components/admin/rep-password-dialog"
import { toast } from "sonner"

const fetchReps = async (): Promise<RepAccount[]> => {
  const users = await db.getUsers()
  return users
    .filter((user) => user.role === "sales_rep" && !isDentalCenterAccount(user))
    .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
}

const emptyAddForm = {
  fullName: "",
  username: "",
  password: "",
  phone: "",
}

function RepSkeleton() {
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

export function ManageRepsView({
  allowDelete = true,
  showAccountId = false,
}: {
  allowDelete?: boolean
  showAccountId?: boolean
}) {
  const { t } = useLanguage()
  const [search, setSearch] = useState("")
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [addForm, setAddForm] = useState(emptyAddForm)
  const [addError, setAddError] = useState("")
  const [adding, setAdding] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [editRep, setEditRep] = useState<RepAccount | null>(null)
  const [passwordRep, setPasswordRep] = useState<RepAccount | null>(null)
  const [deleteRep, setDeleteRep] = useState<RepAccount | null>(null)

  const { data: reps = [], isLoading, isValidating, mutate } = useSWR("manage-reps", fetchReps, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    dedupingInterval: 30000,
    keepPreviousData: true,
  })

  const filteredReps = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return reps
    return reps.filter((rep) =>
      [rep.full_name, rep.username, rep.phone]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    )
  }, [reps, search])

  const openAddDialog = (nextOpen: boolean) => {
    if (adding) return
    setIsAddDialogOpen(nextOpen)
    if (!nextOpen) {
      setAddError("")
      setAddForm(emptyAddForm)
    }
  }

  const handleAddRep = async (event: React.FormEvent) => {
    event.preventDefault()

    const fullName = addForm.fullName.trim()
    const username = addForm.username.trim()
    const password = addForm.password.trim()
    const phoneRaw = addForm.phone.trim()
    const phoneDigits = phoneRaw ? normalizePhone(phoneRaw) : ""

    setAddError("")
    if (!fullName || !username || !password) {
      setAddError(t("rep.requiredFields"))
      return
    }
    if (password.length < 6) {
      setAddError(t("rep.passwordTooShort"))
      return
    }
    if (phoneRaw && !isValidPhoneDigits(phoneDigits)) {
      setAddError(t("rep.phoneInvalid"))
      return
    }

    setAdding(true)
    try {
      const users = await db.getUsers()
      if (users.some((user) => user.username === username)) {
        setAddError(t("rep.usernameTaken"))
        return
      }
      if (phoneDigits && users.some((user) => user.phone === phoneDigits || user.username === phoneDigits)) {
        setAddError(t("rep.phoneTaken"))
        return
      }

      const hashedPassword = await hashPassword(password)
      await db.addUser({
        username,
        password: hashedPassword,
        full_name: fullName,
        phone: phoneDigits || undefined,
        role: "sales_rep",
        is_active: true,
      })

      setAddForm(emptyAddForm)
      setIsAddDialogOpen(false)
      await mutate()
      toast.success(t("rep.addSuccess"))
    } catch (error) {
      console.error("[v0] Error adding sales rep:", error)
      setAddError(t("rep.addError"))
    } finally {
      setAdding(false)
    }
  }

  const toggleRep = async (rep: RepAccount) => {
    const nextActive = !rep.is_active
    if (!nextActive && !window.confirm(t("rep.suspendConfirm"))) return

    setTogglingId(rep.id)
    const optimistic = reps.map((item) => (item.id === rep.id ? { ...item, is_active: nextActive } : item))
    mutate(optimistic, false)

    try {
      const success = await db.setSalesRepActive(rep.id, nextActive)
      if (!success) throw new Error("status update failed")
      toast.success(nextActive ? t("rep.activateSuccess") : t("rep.suspendSuccess"))
      await mutate()
    } catch (error) {
      console.error("[v0] Error toggling sales rep:", error)
      mutate()
      toast.error(t("rep.statusUpdateError"))
    } finally {
      setTogglingId(null)
    }
  }

  if (isLoading && reps.length === 0) {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-bold">{t("rep.adminTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("rep.adminDescription")}</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {[1, 2, 3].map((index) => (
            <RepSkeleton key={index} />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">{t("rep.adminTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("rep.adminDescription")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => mutate()} disabled={isValidating}>
            <RefreshCw className={`h-4 w-4 ${isValidating ? "animate-spin" : ""}`} aria-hidden="true" />
            {t("rep.refresh")}
          </Button>
          <Dialog open={isAddDialogOpen} onOpenChange={openAddDialog}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4" aria-hidden="true" />
                {t("rep.add")}
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
              <DialogHeader className="space-y-3">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
                  <UserPlus className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <div className="space-y-1.5">
                  <DialogTitle className="text-center text-lg font-extrabold">{t("rep.addTitle")}</DialogTitle>
                  <DialogDescription className="text-center">{t("rep.addDescription")}</DialogDescription>
                </div>
              </DialogHeader>
              <form onSubmit={handleAddRep} className="space-y-4" noValidate>
                <div className="space-y-2">
                  <Label htmlFor="add-rep-full-name">{t("rep.fullName")}</Label>
                  <Input
                    id="add-rep-full-name"
                    value={addForm.fullName}
                    onChange={(event) => setAddForm({ ...addForm, fullName: event.target.value })}
                    placeholder={t("rep.fullNamePlaceholder")}
                    autoComplete="name"
                    required
                    disabled={adding}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="add-rep-username">{t("rep.username")}</Label>
                  <Input
                    id="add-rep-username"
                    value={addForm.username}
                    onChange={(event) => setAddForm({ ...addForm, username: event.target.value })}
                    placeholder={t("rep.usernamePlaceholder")}
                    autoComplete="username"
                    required
                    disabled={adding}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="add-rep-password">{t("rep.password")}</Label>
                  <Input
                    id="add-rep-password"
                    type="text"
                    dir="ltr"
                    value={addForm.password}
                    onChange={(event) => setAddForm({ ...addForm, password: event.target.value })}
                    placeholder={t("rep.passwordPlaceholder")}
                    autoComplete="new-password"
                    minLength={6}
                    required
                    disabled={adding}
                    className="text-start"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="add-rep-phone">{t("rep.phoneOptional")}</Label>
                  <Input
                    id="add-rep-phone"
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    value={addForm.phone}
                    onChange={(event) => setAddForm({ ...addForm, phone: event.target.value })}
                    placeholder="09XXXXXXXX"
                    autoComplete="tel"
                    disabled={adding}
                    aria-describedby="add-rep-phone-hint"
                  />
                </div>
                <p id="add-rep-phone-hint" className="text-xs font-medium leading-relaxed text-muted-foreground">
                  {t("rep.phoneHint")}
                </p>
                {addError && (
                  <div
                    role="alert"
                    aria-live="assertive"
                    className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm font-semibold text-destructive"
                  >
                    {addError}
                  </div>
                )}
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <Button type="button" variant="outline" onClick={() => openAddDialog(false)} disabled={adding}>
                    {t("button.cancel")}
                  </Button>
                  <Button type="submit" disabled={adding}>
                    {adding && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    {adding ? t("rep.saving") : t("rep.add")}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("rep.searchPlaceholder")}
          aria-label={t("rep.searchPlaceholder")}
          className="bg-card pr-9"
        />
      </div>

      {reps.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <UserRound className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-muted-foreground">{t("rep.noReps")}</p>
          </CardContent>
        </Card>
      ) : filteredReps.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm font-semibold text-muted-foreground">
            {t("rep.noResults")}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filteredReps.map((rep) => {
            const displayName = rep.full_name || rep.username
            const isActive = rep.is_active
            const busy = togglingId === rep.id

            return (
              <Card key={rep.id} className="overflow-hidden">
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
                        <UserRound className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-extrabold text-foreground" dir="auto">
                          {displayName}
                        </h3>
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                          <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate" dir="auto">
                            {rep.username}
                          </span>
                        </p>
                      </div>
                    </div>
                    <Badge variant={isActive ? "default" : "secondary"}>
                      {isActive ? t("rep.active") : t("rep.suspended")}
                    </Badge>
                  </div>

                  <dl className="space-y-2 rounded-xl bg-secondary/40 p-3 text-sm">
                    <div className="flex items-start gap-2">
                      <User className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <dt className="sr-only">{t("rep.loginLabel")}</dt>
                      <dd className="min-w-0 font-semibold text-foreground" dir="auto">
                        {rep.username || t("rep.notProvided")}
                      </dd>
                    </div>
                    {showAccountId && (
                      <div className="flex items-start gap-2">
                        <User className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                        <dt className="sr-only">{t("rep.accountId")}</dt>
                        <dd className="min-w-0 break-all font-mono text-xs text-muted-foreground" dir="ltr">{rep.id}</dd>
                      </div>
                    )}
                    <div className="flex items-start gap-2">
                      <Phone className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <dt className="sr-only">{t("rep.phoneLabel")}</dt>
                      <dd className="numeric min-w-0 font-semibold" dir="ltr">
                        {rep.phone ? (
                          <a href={`tel:${rep.phone}`} className="hover:text-primary hover:underline">
                            {rep.phone}
                          </a>
                        ) : (
                          t("rep.notProvided")
                        )}
                      </dd>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <dt>{t("rep.registeredAt")}:</dt>
                      <dd className="numeric font-semibold">
                        {rep.created_at ? formatOrderDate(rep.created_at) : t("rep.notProvided")}
                      </dd>
                    </div>
                  </dl>

                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-auto min-h-9 whitespace-normal px-2 py-2 text-center leading-tight"
                      onClick={() => setEditRep(rep)}
                      disabled={busy}
                    >
                      <Pencil className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      {t("rep.edit")}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-auto min-h-9 whitespace-normal px-2 py-2 text-center leading-tight"
                      onClick={() => setPasswordRep(rep)}
                      disabled={busy}
                    >
                      <KeyRound className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      {t("rep.resetPassword")}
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
                      onClick={() => toggleRep(rep)}
                      disabled={busy}
                    >
                      {busy ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                      ) : (
                        <Power className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      {isActive ? t("rep.suspend") : t("rep.activate")}
                    </Button>
                    {allowDelete && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-auto min-h-9 whitespace-normal border-destructive/30 px-2 py-2 text-center leading-tight text-destructive hover:bg-destructive/10"
                        onClick={() => setDeleteRep(rep)}
                        disabled={busy}
                      >
                        <Trash2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        {t("rep.deletePermanent")}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <RepEditDialog
        rep={editRep}
        open={Boolean(editRep)}
        onOpenChange={(open) => {
          if (!open) setEditRep(null)
        }}
        onSaved={() => mutate()}
      />
      <RepPasswordDialog
        rep={passwordRep}
        open={Boolean(passwordRep)}
        onOpenChange={(open) => {
          if (!open) setPasswordRep(null)
        }}
      />
      {allowDelete && (
        <RepDeleteDialog
          rep={deleteRep}
          open={Boolean(deleteRep)}
          onOpenChange={(open) => {
            if (!open) setDeleteRep(null)
          }}
          onDeleted={() => mutate()}
        />
      )}
    </div>
  )
}
