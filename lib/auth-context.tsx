"use client"

import type React from "react"
import { createContext, useContext, useEffect, useState, useCallback, useRef } from "react"
import { db, type User } from "./database"

type AuthContextType = {
  user: User | null
  login: (username: string, password: string) => Promise<boolean>
  logout: () => void
  loading: boolean
  checkUserStatus: () => Promise<boolean>
  disabledError: string | null
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  login: async () => false,
  logout: () => {},
  loading: true,
  checkUserStatus: async () => true,
  disabledError: null,
})

const STORAGE_KEY = "sales_current_user"
const SESSION_EXPIRY_KEY = "sales_session_expiry"
const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000 // 7 days

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [disabledError, setDisabledError] = useState<string | null>(null)
  const isInitializedRef = useRef(false)
  const userRef = useRef<User | null>(null)

  // Keep userRef in sync with user state - prevent duplicate renders
  useEffect(() => {
    userRef.current = user
  }, [user])

  const logout = useCallback(() => {
    setUser(null)
    userRef.current = null
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem(STORAGE_KEY)
        localStorage.removeItem(SESSION_EXPIRY_KEY)
      } catch (e) {
        // localStorage might not be available
      }
    }
  }, [])

  // Stable checkUserStatus that uses ref instead of state dependency
  const checkUserStatus = useCallback(async (): Promise<boolean> => {
    const currentUser = userRef.current
    if (!currentUser) return false

    try {
      const freshUser = await db.getUserById(currentUser.id)

      if (!freshUser || !freshUser.is_active) {
        setDisabledError("حسابك معطل. يرجى التواصل مع المدير")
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
    if (isInitializedRef.current) {
      return
    }
    isInitializedRef.current = true

    const initializeApp = async () => {
      try {
        await db.initializeDefaultData()
      } catch (initError) {
        // Silent fail
      }

      try {
        const storedUser = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null
        const sessionExpiry = typeof window !== "undefined" ? localStorage.getItem(SESSION_EXPIRY_KEY) : null
        
        // Check if session is still valid
        if (storedUser && sessionExpiry) {
          const expiryTime = parseInt(sessionExpiry, 10)
          if (Date.now() > expiryTime) {
            // Session expired
            if (typeof window !== "undefined") {
              localStorage.removeItem(STORAGE_KEY)
              localStorage.removeItem(SESSION_EXPIRY_KEY)
            }
            setLoading(false)
            return
          }

          const parsedUser = JSON.parse(storedUser)
          
          // Try to verify user from DB with timeout
          try {
            const timeoutPromise = new Promise((_, reject) => 
              setTimeout(() => reject(new Error('Timeout')), 5000)
            )
            
            const currentUser = await Promise.race([
              db.getUserById(parsedUser.id),
              timeoutPromise
            ]) as User | null

            if (currentUser && currentUser.is_active) {
              setUser(currentUser)
              userRef.current = currentUser
              // Refresh session expiry
              if (typeof window !== "undefined") {
                localStorage.setItem(SESSION_EXPIRY_KEY, String(Date.now() + SESSION_DURATION))
              }
            } else if (currentUser && !currentUser.is_active) {
              if (typeof window !== "undefined") {
                localStorage.removeItem(STORAGE_KEY)
                localStorage.removeItem(SESSION_EXPIRY_KEY)
              }
              setDisabledError("حسابك معطل. يرجى التواصل مع المدير")
            } else {
              // Use cached data as fallback
              setUser(parsedUser)
              userRef.current = parsedUser
            }
          } catch (dbError) {
            // Database error or timeout - use cached user data
            setUser(parsedUser)
            userRef.current = parsedUser
          }
        }
      } catch (parseError) {
        try {
          if (typeof window !== "undefined") {
            localStorage.removeItem(STORAGE_KEY)
            localStorage.removeItem(SESSION_EXPIRY_KEY)
          }
        } catch (e) {
          // Ignore
        }
      }

      setLoading(false)
    }

    initializeApp()
  }, [])

  const login = async (username: string, password: string): Promise<boolean> => {
    setDisabledError(null)

    try {
      const foundUser = await db.login(username, password)

      if (!foundUser) {
        return false
      }

      if (!foundUser.is_active) {
        setDisabledError("حسابك معطل. يرجى التواصل مع المدير")
        return false
      }

      if (foundUser.role === "admin" && !foundUser.admin_permission) {
        foundUser.admin_permission = "full"
        try {
          await db.updateUser(foundUser.id, { admin_permission: "full" })
        } catch (updateError) {
          // Continue without updating
        }
      }

      setUser(foundUser)
      userRef.current = foundUser
      
      // Store session with expiry
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(foundUser))
        localStorage.setItem(SESSION_EXPIRY_KEY, String(Date.now() + SESSION_DURATION))
      } catch (e) {
        // localStorage might not be available
      }
      
      return true
    } catch (error) {
      return false
    }
  }

  return (
    <AuthContext.Provider value={{ user, login, logout, loading, checkUserStatus, disabledError }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
