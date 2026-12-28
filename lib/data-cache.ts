"use client"

import useSWR, { mutate as globalMutate } from "swr"
import { db, type User, type Order, type BroadcastMessage } from "./database"
import { isDentalCenterAccount } from "./dental-center"

// Cache keys
export const CACHE_KEYS = {
  USERS: "global-users",
  USERS_SALES_REPS: "global-sales-reps",
  BROADCAST_MESSAGES: "global-broadcast-messages",
  ADMIN_ORDERS: "admin-orders",
  MY_ORDERS: (userId: string) => `my-orders-${userId}`,
} as const

// Global SWR config for data that rarely changes
const STABLE_DATA_CONFIG = {
  revalidateOnFocus: false,
  revalidateOnReconnect: false,
  dedupingInterval: 60000, // 1 minute
  errorRetryCount: 1, // Only retry once on error
  errorRetryInterval: 5000,
  keepPreviousData: true,
  focusThrottleInterval: 300000, // 5 minutes - don't check on tab focus
  compare: (a: any, b: any) => JSON.stringify(a) === JSON.stringify(b), // Custom comparison
}

// Fetchers with error handling
const fetchUsers = async (): Promise<User[]> => {
  try {
    return await db.getUsers()
  } catch (error) {
    console.error("[v0] Error fetching users:", error)
    return []
  }
}

const fetchSalesReps = async (): Promise<User[]> => {
  try {
    const users = await db.getUsers()
    return users.filter((u) => u.role === "sales_rep" && !isDentalCenterAccount(u))
  } catch (error) {
    console.error("[v0] Error fetching sales reps:", error)
    return []
  }
}

const fetchBroadcastMessages = async (): Promise<BroadcastMessage[]> => {
  try {
    return await db.getBroadcastMessages({ activeOnly: true, limit: 10 })
  } catch (error) {
    // Don't retry on error - just return empty array
    console.error("[v0] Error fetching broadcast messages:", error)
    return []
  }
}

// Hook for global users data - shared across all components
export function useGlobalUsers() {
  const { data, error, isLoading, mutate } = useSWR(
    CACHE_KEYS.USERS,
    fetchUsers,
    STABLE_DATA_CONFIG
  )
  
  return {
    users: data ?? [],
    isLoading,
    error,
    refresh: mutate,
  }
}

// Hook for sales reps only
export function useGlobalSalesReps() {
  const { data, error, isLoading, mutate } = useSWR(
    CACHE_KEYS.USERS_SALES_REPS,
    fetchSalesReps,
    STABLE_DATA_CONFIG
  )
  
  return {
    salesReps: data ?? [],
    isLoading,
    error,
    refresh: mutate,
  }
}

// Hook for broadcast messages with error handling to prevent retry loop
export function useGlobalBroadcastMessages() {
  const { data, error, isLoading } = useSWR(
    CACHE_KEYS.BROADCAST_MESSAGES,
    fetchBroadcastMessages,
    {
      ...STABLE_DATA_CONFIG,
      errorRetryCount: 0, // Don't retry on error at all
      shouldRetryOnError: false,
    }
  )
  
  return {
    messages: data ?? [],
    isLoading,
    error,
  }
}

// Utility to invalidate all caches
export function invalidateAllCaches() {
  globalMutate(CACHE_KEYS.USERS)
  globalMutate(CACHE_KEYS.USERS_SALES_REPS)
  globalMutate(CACHE_KEYS.BROADCAST_MESSAGES)
}

// Utility to invalidate specific cache
export function invalidateCache(key: string) {
  globalMutate(key)
}
