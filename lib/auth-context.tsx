"use client"

import type React from "react"
import { createContext, useContext, useEffect, useState, useCallback, useRef } from "react"
import { db, type User } from "./database"
import { isDentalCenterAccount } from "./dental-center"
import { takePortalOrigin } from "./history-navigation"

export type LoginResult = { ok: boolean; error?: string }

type AuthContextType = {
  user: User | null
  login: (identifier: string, password: string, options?: { remember?: boolean }) => Promise<LoginResult>
  startSession: (user: User, remember?: boolean) => void
  logout: () => void
  loading: boolean
  checkUserStatus: () => Promise<boolean>
  disabledError: string | null
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  login: async () => ({ ok: false }),
  startSession: () => {},
  logout: () => {},
  loading: true,
  checkUserStatus: async () => true,
  disabledError: null,
})

const STORAGE_KEY = "sales_current_user"
const SESSION_EXPIRY_KEY = "sales_session_expiry"
const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000 // 7 days when "stay logged in" is checked
const SHORT_SESSION_DURATION = 12 * 60 * 60 * 1000 // until the tab closes

function disabledMessageFor(account?: { role?: string | null; email?: string | null } | null) {
  if (isDentalCenterAccount(account)) {
    return "تم إيقاف حساب المركز من الإدارة. يرجى التواصل مع إدارة المبيعات."
  }
  return "حسابك معطل. يرجى التواصل مع المدير"
}

function withoutPassword(user: User): User {
  const { password: _password, ...safeUser } = user
  return safeUser
}

function clearStoredSession() {
  try {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(SESSION_EXPIRY_KEY)
  } catch {
    // localStorage might not be available
  }
  try {
    sessionStorage.removeItem(STORAGE_KEY)
    sessionStorage.removeItem(SESSION_EXPIRY_KEY)
  } catch {
    // sessionStorage might not be available
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [disabledError, setDisabledError] = useState<string | null>(null)
  const isInitialized = useRef(false)
  const userRef = useRef<User | null>(null)

  // Keep userRef in sync with user state
  useEffect(() => {
    userRef.current = user
  }, [user])

  const logout = useCallback(() => {
    setUser(null)
    userRef.current = null
    clearStoredSession()
  }, [])

  const persistSession = useCallback((nextUser: User, remember: boolean) => {
    const safeUser = withoutPassword(nextUser)
    const duration = remember ? SESSION_DURATION : SHORT_SESSION_DURATION
    const expiry = String(Date.now() + duration)

    try {
      if (remember) {
        sessionStorage.removeItem(STORAGE_KEY)
        sessionStorage.removeItem(SESSION_EXPIRY_KEY)
        localStorage.setItem(STORAGE_KEY, JSON.stringify(safeUser))
        localStorage.setItem(SESSION_EXPIRY_KEY, expiry)
      } else {
        localStorage.removeItem(STORAGE_KEY)
        localStorage.removeItem(SESSION_EXPIRY_KEY)
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(safeUser))
        sessionStorage.setItem(SESSION_EXPIRY_KEY, expiry)
      }
    } catch {
      // Storage might not be available; the in-memory session still works.
    }
  }, [])

  const startSession = useCallback(
    (nextUser: User, remember = true) => {
      const safeUser = withoutPassword(nextUser)
      setDisabledError(null)
      setUser(safeUser)
      userRef.current = safeUser
      persistSession(safeUser, remember)
    },
    [persistSession],
  )

  // Stable checkUserStatus that uses ref instead of state dependency
  const checkUserStatus = useCallback(async (): Promise<boolean> => {
    const currentUser = userRef.current
    if (!currentUser) return false

    try {
      const freshUser = await db.getUserById(currentUser.id)

      if (!freshUser || !freshUser.is_active) {
        setDisabledError(disabledMessageFor(freshUser ?? currentUser))
        logout()
        return false
      }
      return true
    } catch (error) {
      // On error, keep user logged in
      return true
    }
  }, [logout])

  useEffect(() => {
    if (isInitialized.current) {
      return
    }
    isInitialized.current = true

    const initializeApp = async () => {
      try {
        await db.initializeDefaultData()
      } catch (initError) {
        // Silent fail
      }

      try {
        let storage: Storage | null = null
        let storedUser: string | null = null

        try {
          storedUser = localStorage.getItem(STORAGE_KEY)
          if (storedUser) storage = localStorage
        } catch {
          // Ignore storage access errors
        }

        if (!storedUser) {
          try {
            storedUser = sessionStorage.getItem(STORAGE_KEY)
            if (storedUser) storage = sessionStorage
          } catch {
            // Ignore storage access errors
          }
        }

        const sessionExpiry = storage?.getItem(SESSION_EXPIRY_KEY) ?? null

        // Check if session is still valid
        if (storedUser && sessionExpiry && Date.now() > parseInt(sessionExpiry, 10)) {
          clearStoredSession()
          setLoading(false)
          return
        }

        if (storedUser) {
          const parsedUser = JSON.parse(storedUser) as User

          // Try to verify user from DB, but don't block on failure
          try {
            const currentUser = await db.getUserById(parsedUser.id)

            if (currentUser && currentUser.is_active) {
              setUser(currentUser)
              userRef.current = currentUser
              const duration = storage === sessionStorage ? SHORT_SESSION_DURATION : SESSION_DURATION
              storage?.setItem(SESSION_EXPIRY_KEY, String(Date.now() + duration))
            } else if (currentUser && !currentUser.is_active) {
              clearStoredSession()
              setDisabledError(disabledMessageFor(currentUser))
            } else if (isDentalCenterAccount(parsedUser)) {
              // Centers must have a verified active account to stay signed in.
              clearStoredSession()
              setDisabledError(disabledMessageFor(parsedUser))
            } else {
              // User might have been deleted for legacy accounts; keep cached data as fallback
              setUser(parsedUser)
              userRef.current = parsedUser
            }
          } catch (dbError) {
            // Database error - use cached user data to allow offline access
            setUser(parsedUser)
            userRef.current = parsedUser
          }
        }
      } catch (parseError) {
        clearStoredSession()
      }

      setLoading(false)
    }

    initializeApp()
  }, [])

  const login = async (
    identifier: string,
    password: string,
    options?: { remember?: boolean },
  ): Promise<LoginResult> => {
    setDisabledError(null)

    try {
      const foundUser = await db.login(identifier, password)

      if (!foundUser) {
        return { ok: false, error: "اسم المستخدم أو رقم الهاتف أو كلمة المرور غير صحيحة" }
      }

      if (!foundUser.is_active) {
        const message = disabledMessageFor(foundUser)
        setDisabledError(message)
        return { ok: false, error: message }
      }

      if (foundUser.role === "admin" && !foundUser.admin_permission) {
        foundUser.admin_permission = "full"
        try {
          await db.updateUser(foundUser.id, { admin_permission: "full" })
        } catch (updateError) {
          // Continue without updating
        }
      }

      startSession(foundUser, options?.remember !== false)

      const portalOrigin = takePortalOrigin()

      if (isDentalCenterAccount(foundUser)) {
        if (portalOrigin) {
          // Login was opened from the portal itself: return to that existing
          // entry instead of replacing it with a duplicate /centers entry.
          window.history.back()
        } else {
          window.location.replace("/centers")
        }
      }

      return { ok: true }
    } catch (error) {
      return { ok: false, error: "تعذر تسجيل الدخول. حاول مرة أخرى" }
    }
  }

  return (
    <AuthContext.Provider value={{ user, login, startSession, logout, loading, checkUserStatus, disabledError }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
