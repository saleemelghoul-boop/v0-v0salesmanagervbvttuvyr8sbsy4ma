import type { NotificationReadDiagnostic } from "@/lib/database"

type NotificationReadDiagnosticsProps = {
  diagnostic: NotificationReadDiagnostic | null
  isArabic: boolean
}

export function NotificationReadDiagnostics({ diagnostic, isArabic }: NotificationReadDiagnosticsProps) {
  if (diagnostic && !diagnostic.error) return null

  const label = (arabic: string, english: string) => isArabic ? arabic : english
  const returnedRow = diagnostic?.returnedRows[0]

  return (
    <details open className="rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm">
      <summary className="cursor-pointer font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {label("تشخيص آخر تحديث للإشعار", "Latest notification update diagnostics")}
      </summary>
      {!diagnostic ? (
        <p className="mt-3 text-muted-foreground">
          {label("لم تُسجّل محاولة قراءة بعد.", "No read attempt has been recorded yet.")}
        </p>
      ) : (
        <dl className="mt-3 grid gap-x-4 gap-y-2 sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">{label("الخطأ", "Error")}</dt>
            <dd className="mt-0.5 break-words font-mono text-xs text-foreground" dir="auto">
              {diagnostic.error ? JSON.stringify(diagnostic.error) : label("لا يوجد", "None")}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{label("الصفوف المتأثرة", "Affected count")}</dt>
            <dd className="mt-0.5 font-mono text-foreground" dir="ltr">{diagnostic.affectedCount ?? "null"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{label("عدد الصفوف المُعادة (data.length)", "Returned rows (data.length)")}</dt>
            <dd className="mt-0.5 font-mono text-foreground" dir="ltr">{diagnostic.dataLength}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{label("معرّف الإشعار المطلوب (id)", "Requested notification id")}</dt>
            <dd className="mt-0.5 break-all font-mono text-xs text-foreground" dir="ltr">{diagnostic.notificationId}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{label("معرّف المستخدم في الجلسة", "Session user_id")}</dt>
            <dd className="mt-0.5 break-all font-mono text-xs text-foreground" dir="ltr">{diagnostic.sessionUserId}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{label("معرّف الإشعار المُعاد (id)", "Returned notification id")}</dt>
            <dd className="mt-0.5 break-all font-mono text-xs text-foreground" dir="ltr">{returnedRow?.id ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{label("user_id في الصف المُعاد", "Returned row user_id")}</dt>
            <dd className="mt-0.5 break-all font-mono text-xs text-foreground" dir="ltr">{returnedRow?.user_id ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{label("حالة القراءة المُعادة", "Returned is_read")}</dt>
            <dd className="mt-0.5 font-mono text-foreground" dir="ltr">{returnedRow ? String(returnedRow.is_read) : "—"}</dd>
          </div>
        </dl>
      )}
    </details>
  )
}
