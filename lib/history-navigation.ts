"use client"

import { useCallback, useEffect, useRef } from "react"
import { toast } from "sonner"

const NAV_STATE_KEY = "__foramenNavigation"
const EXIT_HINT_TOAST_ID = "foramen-exit-hint"
const PORTAL_ORIGIN_KEY = "foramen_portal_origin"
const PORTAL_PATH = "/centers"

type NavEntryKind = "tab" | "guard" | "overlay"

type ForamenNavState = {
  [NAV_STATE_KEY]: true
  entryId: string
  kind: NavEntryKind
  variant?: string
  scope?: string | null
  tab?: string
  root?: boolean
  overlayId?: string
  // Set on the session's base entry when the visitor entered the dashboard
  // from an existing page (the /centers portal), so leaving can step back onto
  // that entry instead of pushing a duplicate.
  origin?: string | null
}

// The portal marks the visit when it hands the visitor to the orders dashboard
// in the same tab. The dashboard base entry consumes it once for its history.
export function rememberPortalOrigin() {
  try {
    sessionStorage.setItem(PORTAL_ORIGIN_KEY, PORTAL_PATH)
  } catch {
    // Storage might be unavailable; navigation still works without the marker.
  }
}

// Reads the marker without consuming it so the route guard can decide whether
// this visit came from the portal's orders CTA before the dashboard mounts.
export function hasPortalOrigin(): boolean {
  try {
    return sessionStorage.getItem(PORTAL_ORIGIN_KEY) === PORTAL_PATH
  } catch {
    return false
  }
}

export function takePortalOrigin(): string | null {
  try {
    const stored = sessionStorage.getItem(PORTAL_ORIGIN_KEY)
    if (stored) sessionStorage.removeItem(PORTAL_ORIGIN_KEY)
    return stored === PORTAL_PATH ? stored : null
  } catch {
    return null
  }
}

let entrySequence = 0
const createEntryId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${++entrySequence}`

// In-memory mirror of the app-owned history entries from the base entry upward.
// Overlay entries are pushed above tab entries, so closing a lower overlay can
// unwind every entry above it in one history.go() call.
let trail: ForamenNavState[] = []
let trailIndex = -1
let traversalPending = false
let traversalTimer: number | null = null
let removalRetryTimer: number | null = null

function readNavState(): ForamenNavState | null {
  if (typeof window === "undefined") return null
  const state: unknown = window.history.state
  if (state && typeof state === "object" && (state as Record<string, unknown>)[NAV_STATE_KEY] === true) {
    return state as ForamenNavState
  }
  return null
}

function clearTraversalPending() {
  traversalPending = false
  if (traversalTimer !== null) {
    window.clearTimeout(traversalTimer)
    traversalTimer = null
  }
}

function markTraversalPending() {
  traversalPending = true
  if (traversalTimer !== null) window.clearTimeout(traversalTimer)
  // Fallback in case the browser ignores history.go() (for example after a
  // full reload with a single entry).
  traversalTimer = window.setTimeout(() => {
    traversalPending = false
    traversalTimer = null
  }, 600)
}

function syncTrailFromHistory(): { previous: ForamenNavState | null; current: ForamenNavState | null } {
  const previous = trailIndex >= 0 ? trail[trailIndex] ?? null : null
  const current = readNavState()
  clearTraversalPending()
  if (!current) {
    trail = []
    trailIndex = -1
    return { previous, current: null }
  }
  const index = trail.findIndex((entry) => entry.entryId === current.entryId)
  if (index >= 0) {
    trailIndex = index
  } else {
    trail = [current]
    trailIndex = 0
  }
  return { previous, current }
}

function recordPush(state: ForamenNavState) {
  const base = readNavState()
  if (trailIndex < 0) {
    const current = base
    trail = current ? [current] : []
    trailIndex = trail.length - 1
  }
  trail = trail.slice(0, trailIndex + 1)
  trail.push(state)
  trailIndex = trail.length - 1
}

function pushOverlayEntry(entryId: string, overlayId: string) {
  const base = readNavState()
  const next: ForamenNavState = {
    [NAV_STATE_KEY]: true,
    entryId,
    kind: "overlay",
    variant: base?.variant,
    scope: base?.scope ?? null,
    tab: base?.tab,
    overlayId,
  }
  window.history.pushState(next, "", window.location.href)
  recordPush(next)
}

function syncTrailIndex(): number {
  const current = readNavState()
  if (!current) return -1
  if (trailIndex < 0 || trail[trailIndex]?.entryId !== current.entryId) {
    const fallbackIndex = trail.findIndex((entry) => entry.entryId === current.entryId)
    if (fallbackIndex >= 0) trailIndex = fallbackIndex
    else {
      trail = [current]
      trailIndex = 0
    }
  }
  return trailIndex
}

function popEntriesAbove(entryId: string) {
  if (typeof window === "undefined") return
  if (traversalPending) {
    // Another unwind is still in flight. Retry once it settles so closing two
    // stacked overlays in quick succession does not strand a history entry.
    if (traversalTimer !== null) {
      if (removalRetryTimer !== null) window.clearTimeout(removalRetryTimer)
      removalRetryTimer = window.setTimeout(() => {
        removalRetryTimer = null
        if (traversalPending) return
        if (readNavState()?.entryId === entryId) popEntriesAbove(entryId)
      }, 150)
    }
    return
  }
  if (syncTrailIndex() < 0) return

  const entryIndex = trail.findIndex((entry) => entry.entryId === entryId)
  if (entryIndex < 0 || entryIndex > trailIndex) return

  const targetIndex = entryIndex - 1
  if (targetIndex < 0) return

  const steps = trailIndex - targetIndex
  if (steps <= 0) return

  markTraversalPending()
  window.history.go(-steps)
}

// Leaves the dashboard for a page outside its tab history (the /centers portal).
// Dashboard-owned entries are unwound first so they never stay behind for the
// back gesture to replay.
function exitDashboard(href: string) {
  if (typeof window === "undefined") {
    return
  }

  const current = readNavState()
  const index = syncTrailIndex()
  if (!current || index < 0) {
    window.location.replace(href)
    return
  }

  const base = trail[0]
  const stepsToBase = index

  // Entered from an existing entry of the target page (for example the portal's
  // orders CTA): step back onto that entry instead of pushing or replacing it.
  if (base?.origin === href) {
    markTraversalPending()
    window.history.go(-(stepsToBase + 1))
    return
  }

  if (stepsToBase === 0) {
    window.location.replace(href)
    return
  }

  // Rewind to the session base, then replace it so no dashboard entry survives.
  let fallbackTimer: number | null = null
  const leave = () => {
    window.removeEventListener("popstate", leave)
    if (fallbackTimer !== null) window.clearTimeout(fallbackTimer)
    window.location.replace(href)
  }
  window.addEventListener("popstate", leave)
  markTraversalPending()
  window.history.go(-stepsToBase)
  fallbackTimer = window.setTimeout(() => {
    window.removeEventListener("popstate", leave)
    window.location.replace(href)
  }, 600)
}

type SetupOptions = {
  variant: string
  scope?: string | null
  rootTab: string
  validTabs: readonly string[]
  exitGuard: boolean
}

function repairTabEntry(
  entryId: string,
  variant: string,
  scope: string | null,
  tab: string,
  rootTab: string,
  origin: string | null = null,
): ForamenNavState {
  return {
    [NAV_STATE_KEY]: true,
    entryId,
    kind: "tab",
    variant,
    scope,
    tab,
    root: tab === rootTab,
    origin,
  }
}

function setupTabHistory({ variant, scope = null, rootTab, validTabs, exitGuard }: SetupOptions): string {
  const existing = readNavState()
  const sameSession = Boolean(existing && existing.variant === variant && (existing.scope ?? null) === scope)

  if (sameSession && existing) {
    clearTraversalPending()
    if (existing.kind === "overlay" || (existing.kind === "guard" && !exitGuard)) {
      // The overlay UI is not restored after a reload, so collapse its entry
      // back into the underlying tab entry instead of leaving a dead layer.
      // Legacy guard entries for opt-out dashboards are collapsed the same way.
      const restoredTab = existing.tab && validTabs.includes(existing.tab) ? existing.tab : rootTab
      const repaired = repairTabEntry(
        existing.entryId,
        variant,
        scope,
        restoredTab,
        rootTab,
        existing.origin ?? null,
      )
      window.history.replaceState(repaired, "", window.location.href)
      trail = [repaired]
      trailIndex = 0
      return restoredTab
    }

    trail = [existing]
    trailIndex = 0

    if (exitGuard && existing.kind === "tab" && existing.root) {
      // Landed back on the root base entry (for example after reloading at the
      // dashboard root). Re-add the absorbing guard so the next back press does
      // not immediately leave the app.
      const guard: ForamenNavState = {
        [NAV_STATE_KEY]: true,
        entryId: createEntryId("guard"),
        kind: "guard",
        variant,
        scope,
        tab: rootTab,
        root: true,
      }
      window.history.pushState(guard, "", window.location.href)
      trail.push(guard)
      trailIndex = 1
    }

    return existing.tab && validTabs.includes(existing.tab) ? existing.tab : rootTab
  }

  clearTraversalPending()
  const base: ForamenNavState = {
    [NAV_STATE_KEY]: true,
    entryId: createEntryId("tab"),
    kind: "tab",
    variant,
    scope,
    tab: rootTab,
    root: true,
    origin: takePortalOrigin(),
  }
  window.history.replaceState(base, "", window.location.href)

  if (!exitGuard) {
    // Without a guard, the root tab owns exactly one history entry and the
    // back gesture returns to the page that opened the dashboard.
    trail = [base]
    trailIndex = 0
    return rootTab
  }

  const guard: ForamenNavState = {
    [NAV_STATE_KEY]: true,
    entryId: createEntryId("guard"),
    kind: "guard",
    variant,
    scope,
    tab: rootTab,
    root: true,
  }
  window.history.pushState(guard, "", window.location.href)

  trail = [base, guard]
  trailIndex = 1
  return rootTab
}

type UseTabHistoryOptions<T extends string> = {
  variant: string
  scope?: string | null
  tabs: readonly T[]
  rootTab: T
  activeTab: T
  setActiveTab: (tab: T) => void
  exitHint: string
  exitGuard?: boolean
}

export function useTabHistory<T extends string>({
  variant,
  scope = null,
  tabs,
  rootTab,
  activeTab,
  setActiveTab,
  exitHint,
  exitGuard = true,
}: UseTabHistoryOptions<T>) {
  const activeTabRef = useRef(activeTab)
  activeTabRef.current = activeTab
  const setTabRef = useRef(setActiveTab)
  setTabRef.current = setActiveTab
  const tabsRef = useRef(tabs)
  tabsRef.current = tabs
  const rootTabRef = useRef(rootTab)
  rootTabRef.current = rootTab
  const exitHintRef = useRef(exitHint)
  exitHintRef.current = exitHint
  const exitGuardRef = useRef(exitGuard)
  exitGuardRef.current = exitGuard

  useEffect(() => {
    const restoredTab = setupTabHistory({
      variant,
      scope,
      rootTab: rootTabRef.current,
      validTabs: tabsRef.current,
      exitGuard: exitGuardRef.current,
    })
    if (restoredTab !== activeTabRef.current && tabsRef.current.includes(restoredTab as T)) {
      activeTabRef.current = restoredTab as T
      setTabRef.current(restoredTab as T)
    }

    const handlePopState = () => {
      const { previous, current } = syncTrailFromHistory()
      if (!current) return

      if (current.variant !== variant || (current.scope ?? null) !== scope) {
        // Stale entry from an earlier dashboard session: keep the current
        // dashboard on its own root instead of applying the old tab.
        if (activeTabRef.current !== rootTabRef.current) {
          activeTabRef.current = rootTabRef.current
          setTabRef.current(rootTabRef.current)
        }
        return
      }

      if (!exitGuardRef.current && current.kind === "guard") {
        // Guard entries from older builds made repeated back presses stall on
        // the same page. Collapse them in place into the root tab entry.
        const restoredTab =
          current.tab && tabsRef.current.includes(current.tab as T) ? (current.tab as T) : rootTabRef.current
        const repaired = repairTabEntry(
          current.entryId,
          variant,
          scope,
          restoredTab,
          rootTabRef.current,
          current.origin ?? null,
        )
        window.history.replaceState(repaired, "", window.location.href)
        if (trailIndex >= 0 && trail[trailIndex]?.entryId === current.entryId) {
          trail[trailIndex] = repaired
        }
        if (restoredTab !== activeTabRef.current) {
          activeTabRef.current = restoredTab
          setTabRef.current(restoredTab)
        }
        return
      }

      const nextTab =
        current.tab && tabsRef.current.includes(current.tab as T) ? (current.tab as T) : rootTabRef.current

      if (exitGuardRef.current && previous?.kind === "guard" && current.kind === "tab" && current.root) {
        // Back press at the dashboard root: absorb it, close any transient
        // dialog, and ask for another press before leaving the app.
        window.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", code: "Escape", keyCode: 27, bubbles: true }),
        )
        toast(exitHintRef.current, { id: EXIT_HINT_TOAST_ID })
        return
      }

      if (nextTab !== activeTabRef.current) {
        activeTabRef.current = nextTab
        setTabRef.current(nextTab)
      }
    }

    window.addEventListener("popstate", handlePopState)
    return () => window.removeEventListener("popstate", handlePopState)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant, scope])

  const navigateToTab = useCallback(
    (nextTab: T, options: { replace?: boolean } = {}) => {
      if (!tabsRef.current.includes(nextTab)) return

      if (options.replace) {
        const current = readNavState()
        const entryId = current?.entryId ?? createEntryId("tab")
        const nextState: ForamenNavState = {
          [NAV_STATE_KEY]: true,
          entryId,
          kind: "tab",
          variant,
          scope,
          tab: nextTab,
          root: nextTab === rootTabRef.current,
          origin: current?.origin ?? null,
        }
        window.history.replaceState(nextState, "", window.location.href)
        if (trailIndex >= 0 && trail[trailIndex]?.entryId === entryId) {
          trail[trailIndex] = nextState
        } else {
          trail = [nextState]
          trailIndex = 0
        }
        activeTabRef.current = nextTab
        setTabRef.current(nextTab)
        return
      }

      if (nextTab === activeTabRef.current) return

      const nextState: ForamenNavState = {
        [NAV_STATE_KEY]: true,
        entryId: createEntryId("tab"),
        kind: "tab",
        variant,
        scope,
        tab: nextTab,
        root: nextTab === rootTabRef.current,
      }
      window.history.pushState(nextState, "", window.location.href)
      recordPush(nextState)
      activeTabRef.current = nextTab
      setTabRef.current(nextTab)
    },
    [variant, scope],
  )

  const exitTo = useCallback((href: string) => {
    exitDashboard(href)
  }, [])

  return { navigateToTab, exitTo }
}

export function useHistoryOverlay(open: boolean, onDismiss: () => void, overlayId = "overlay") {
  const activeEntryRef = useRef<string | null>(null)
  const dismissRef = useRef(onDismiss)
  dismissRef.current = onDismiss

  useEffect(() => {
    if (!open) return

    const entryId = createEntryId(overlayId)
    activeEntryRef.current = entryId
    pushOverlayEntry(entryId, overlayId)

    const handlePopState = () => {
      const activeEntryId = activeEntryRef.current
      if (!activeEntryId) return
      const current = readNavState()
      if (current?.entryId === activeEntryId) return
      // A newer overlay stacked above this one may be the one that closed.
      // Landing on an entry pushed after ours means this overlay stays open.
      if (current) {
        const currentIndex = trail.findIndex((entry) => entry.entryId === current.entryId)
        const ownIndex = trail.findIndex((entry) => entry.entryId === activeEntryId)
        if (ownIndex >= 0 && currentIndex > ownIndex) return
      }
      activeEntryRef.current = null
      dismissRef.current()
    }

    window.addEventListener("popstate", handlePopState)

    return () => {
      window.removeEventListener("popstate", handlePopState)
      const entryToRemove = activeEntryRef.current
      activeEntryRef.current = null
      if (entryToRemove) popEntriesAbove(entryToRemove)
    }
  }, [open, overlayId])
}
