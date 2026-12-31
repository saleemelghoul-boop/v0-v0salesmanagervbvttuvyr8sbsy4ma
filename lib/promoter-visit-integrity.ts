import type { PromoterActivityLog, PromoterVisit } from "./promoter-visits"
import { formatVisitAlertKey, getPromoterKey } from "./promoter-visits"

export const OUT_OF_RANGE_METERS = 300
export const QUICK_PASS_DURATION_MS = 60_000
export const DUPLICATE_WINDOW_MS = 30 * 60_000
export const DUPLICATE_RADIUS_METERS = 200
const ACTIVITY_MATCH_WINDOW_MS = 10 * 60_000
const EARTH_RADIUS_METERS = 6_371_000

export type VisitAlertKind = "out_of_range" | "quick_pass" | "duplicate"

export interface VisitAlert {
  kind: VisitAlertKind
  label: string
  detail: string
  distanceMeters: number | null
  timeGapMs: number | null
}

export interface VisitIntegrity {
  activityId: string | null
  observedDurationMs: number | null
  distanceFromCenterMeters: number | null
  timeGapMs: number | null
  alerts: VisitAlert[]
}

export const VISIT_ALERT_LABELS: Record<VisitAlertKind, string> = {
  out_of_range: "خارج النطاق",
  quick_pass: "مرور سريع",
  duplicate: "تكرار",
}

type Coordinates = { latitude: number; longitude: number }

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180
}

export function haversineMeters(a: Coordinates, b: Coordinates): number {
  const dLat = toRadians(b.latitude - a.latitude)
  const dLng = toRadians(b.longitude - a.longitude)
  const lat1 = toRadians(a.latitude)
  const lat2 = toRadians(b.latitude)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)))
}

function normalizeCenter(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase()
}

function timeValue(value: string | null | undefined): number | null {
  if (!value) return null
  const parsed = Date.parse(value)
  return Number.isFinite(parsed) ? parsed : null
}

// Observed duration spans the earliest and latest recorded point of the log, so the
// result is identical no matter which field or row was written last.
function getObservedDurationMs(activity: PromoterActivityLog): number | null {
  const points = [
    timeValue(activity.openedAt),
    timeValue(activity.lastActivityAt),
    timeValue(activity.submittedAt),
  ].filter((value): value is number => value !== null)

  if (points.length === 0) return null
  return Math.max(...points) - Math.min(...points)
}

function activityAnchor(activity: PromoterActivityLog): Coordinates | null {
  const point = activity.submitPosition ?? activity.openPosition
  return point ? { latitude: point.latitude, longitude: point.longitude } : null
}

function activityTime(activity: PromoterActivityLog): number | null {
  return timeValue(activity.submittedAt) ?? timeValue(activity.openedAt)
}

function matchActivities(
  visits: PromoterVisit[],
  activities: PromoterActivityLog[],
): Map<string, PromoterActivityLog> {
  const matches = new Map<string, PromoterActivityLog>()
  const usedActivities = new Set<string>()
  const byPromoter = new Map<string, PromoterActivityLog[]>()
  for (const activity of activities) {
    const list = byPromoter.get(activity.promoterKey)
    if (list) list.push(activity)
    else byPromoter.set(activity.promoterKey, [activity])
  }

  const ordered = [...visits].sort(
    (a, b) => (timeValue(a.visitedAt) ?? 0) - (timeValue(b.visitedAt) ?? 0),
  )

  // Exact submit timestamps come from the same capture moment, so link those first.
  const pending: PromoterVisit[] = []
  for (const visit of ordered) {
    const exact = (byPromoter.get(getPromoterKey(visit)) ?? []).find(
      (activity) =>
        !usedActivities.has(activity.id) && activity.submittedAt === visit.visitedAt,
    )
    if (exact) {
      usedActivities.add(exact.id)
      matches.set(visit.id, exact)
    } else {
      pending.push(visit)
    }
  }

  // Remaining visits are linked to the closest candidate point, then to the nearest moment.
  for (const visit of pending) {
    const visitTime = timeValue(visit.visitedAt)
    const candidates = (byPromoter.get(getPromoterKey(visit)) ?? []).filter((activity) => {
      if (usedActivities.has(activity.id)) return false
      const at = activityTime(activity)
      if (at === null || visitTime === null) return false
      return Math.abs(at - visitTime) <= ACTIVITY_MATCH_WINDOW_MS
    })
    if (candidates.length === 0) continue

    const scored = candidates.map((activity) => {
      const anchor = activityAnchor(activity)
      const distance = anchor ? haversineMeters(anchor, visit) : Number.POSITIVE_INFINITY
      const gap = Math.abs((activityTime(activity) ?? 0) - (visitTime ?? 0))
      return { activity, distance, gap }
    })
    scored.sort((a, b) => a.distance - b.distance || a.gap - b.gap)
    const best = scored[0]
    usedActivities.add(best.activity.id)
    matches.set(visit.id, best.activity)
  }

  return matches
}

function buildVisitAlerts(
  visit: PromoterVisit,
  activity: PromoterActivityLog | null,
  distanceFromCenterMeters: number | null,
  observedDurationMs: number | null,
  timeGapMs: number | null,
): VisitAlert[] {
  const alerts: VisitAlert[] = []

  if (activity && distanceFromCenterMeters !== null) {
    const accuracyAllowance = Math.max(
      visit.accuracy ?? 0,
      activity.openPosition?.accuracy ?? 0,
    )
    if (distanceFromCenterMeters - accuracyAllowance > OUT_OF_RANGE_METERS) {
      alerts.push({
        kind: "out_of_range",
        label: VISIT_ALERT_LABELS.out_of_range,
        detail: `فتح المندوب الصفحة على بُعد ${formatDistanceMeters(distanceFromCenterMeters)} من موقع المركز المسجل في الزيارة.`,
        distanceMeters: distanceFromCenterMeters,
        timeGapMs,
      })
    }
  }

  if (activity?.submittedAt && observedDurationMs !== null && observedDurationMs < QUICK_PASS_DURATION_MS) {
    alerts.push({
      kind: "quick_pass",
      label: VISIT_ALERT_LABELS.quick_pass,
      detail: `المدة المرصودة بين أقدم وأحدث نقطة ${formatObservedDuration(observedDurationMs)} فقط.`,
      distanceMeters: distanceFromCenterMeters,
      timeGapMs: observedDurationMs,
    })
  }

  return alerts
}

export function buildVisitIntegrity(
  visits: PromoterVisit[],
  activities: PromoterActivityLog[],
  dismissedAlertKeys?: ReadonlySet<string>,
): Map<string, VisitIntegrity> {
  const matched = matchActivities(visits, activities)
  const result = new Map<string, VisitIntegrity>()

  for (const visit of visits) {
    const activity = matched.get(visit.id) ?? null
    const observedDurationMs = activity ? getObservedDurationMs(activity) : null

    let distanceFromCenterMeters: number | null = null
    if (activity?.openPosition) {
      distanceFromCenterMeters = haversineMeters(
        {
          latitude: activity.openPosition.latitude,
          longitude: activity.openPosition.longitude,
        },
        { latitude: visit.latitude, longitude: visit.longitude },
      )
    }

    const anchored = activity ? activityAnchor(activity) : null
    let timeGapMs: number | null = null
    if (activity) {
      const submitted = timeValue(activity.submittedAt)
      const opened = timeValue(activity.openedAt)
      const visited = timeValue(visit.visitedAt)
      if (submitted !== null && opened !== null) timeGapMs = submitted - opened
      else if (visited !== null && opened !== null) timeGapMs = visited - opened
    }

    result.set(visit.id, {
      activityId: activity?.id ?? null,
      observedDurationMs,
      distanceFromCenterMeters,
      timeGapMs,
      alerts: buildVisitAlerts(visit, activity, distanceFromCenterMeters, observedDurationMs, timeGapMs),
    })
  }

  // Duplicate visits need the whole set, so detect them after per-visit metrics exist.
  const byPromoter = new Map<string, PromoterVisit[]>()
  for (const visit of visits) {
    const key = getPromoterKey(visit)
    const list = byPromoter.get(key)
    if (list) list.push(visit)
    else byPromoter.set(key, [visit])
  }

  for (const group of byPromoter.values()) {
    if (group.length < 2) continue
    for (let i = 0; i < group.length; i += 1) {
      const visit = group[i]
      const visitTime = timeValue(visit.visitedAt)
      if (visitTime === null) continue
      const visitCenter = normalizeCenter(visit.centerName)

      let nearestGap: number | null = null
      let nearSamePlace = false
      let sameCenter = false

      for (let j = 0; j < group.length; j += 1) {
        if (i === j) continue
        const other = group[j]
        const otherTime = timeValue(other.visitedAt)
        if (otherTime === null) continue
        const gap = Math.abs(visitTime - otherTime)
        if (gap > DUPLICATE_WINDOW_MS) continue
        if (nearestGap === null || gap < nearestGap) nearestGap = gap

        const otherCenter = normalizeCenter(other.centerName)
        if (visitCenter && visitCenter === otherCenter) sameCenter = true
        if (
          haversineMeters(
            { latitude: visit.latitude, longitude: visit.longitude },
            { latitude: other.latitude, longitude: other.longitude },
          ) <= DUPLICATE_RADIUS_METERS
        ) {
          nearSamePlace = true
        }
      }

      if (nearestGap === null || (!sameCenter && !nearSamePlace)) continue

      const integrity = result.get(visit.id)
      if (!integrity) continue
      integrity.alerts.push({
        kind: "duplicate",
        label: VISIT_ALERT_LABELS.duplicate,
        detail: sameCenter
          ? `زيارة أخرى لنفس المندوب في نفس المركز خلال ${formatObservedDuration(nearestGap)}.`
          : `زيارة أخرى لنفس المندوب على بُعد أقل من ${DUPLICATE_RADIUS_METERS} م خلال ${formatObservedDuration(nearestGap)}.`,
        distanceMeters: integrity.distanceFromCenterMeters,
        timeGapMs: nearestGap,
      })
    }
  }

  if (dismissedAlertKeys && dismissedAlertKeys.size > 0) {
    for (const [visitId, integrity] of result) {
      if (integrity.alerts.length === 0) continue
      integrity.alerts = integrity.alerts.filter(
        (alert) => !dismissedAlertKeys.has(formatVisitAlertKey(visitId, alert.kind)),
      )
    }
  }

  return result
}

export function compareVisitIntegrityPriority(a: VisitIntegrity, b: VisitIntegrity): number {
  const distanceA = a.distanceFromCenterMeters ?? -1
  const distanceB = b.distanceFromCenterMeters ?? -1
  if (distanceA !== distanceB) return distanceB - distanceA

  const durationA = a.observedDurationMs ?? Number.POSITIVE_INFINITY
  const durationB = b.observedDurationMs ?? Number.POSITIVE_INFINITY
  if (durationA !== durationB) return durationA - durationB

  return 0
}

export function formatObservedDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000))
  if (totalSeconds < 60) return `${totalSeconds} ثانية`

  const totalMinutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  if (totalMinutes < 60) {
    return seconds > 0 ? `${totalMinutes} دقيقة و${seconds} ثانية` : `${totalMinutes} دقيقة`
  }

  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return minutes > 0 ? `${hours} ساعة و${minutes} دقيقة` : `${hours} ساعة`
}

export function formatDistanceMeters(meters: number): string {
  if (meters < 10) return "أقل من 10 أمتار"
  if (meters < 1000) return `${Math.round(meters)} م`
  return `${(meters / 1000).toFixed(1)} كم`
}
