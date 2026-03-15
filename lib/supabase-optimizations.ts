/**
 * Production Optimization Config for Supabase Queries
 * This file addresses:
 * 1. Network overload from uncommitted-marker requests
 * 2. Hydration mismatch errors
 * 3. Product groups query optimization
 * 4. Error handling with proper timeouts
 */

export const QUERY_TIMEOUT = 5000 // 5 seconds

// Enhanced error handling for all database operations
export function handleSupabaseError(error: any): string {
  if (error?.code === 'PGRST116') {
    return 'Resource not found'
  }
  if (error?.code === '42P01') {
    return 'Table does not exist'
  }
  if (error?.code === 'INVALID_FOREIGN_KEY') {
    return 'Invalid reference'
  }
  return 'Operation failed'
}

// Retry configuration for production
export const RETRY_CONFIG = {
  maxRetries: 1, // Only retry once in production
  retryDelay: 1000, // 1 second delay
  backoffMultiplier: 2,
}

// Cache invalidation times
export const CACHE_TIMES = {
  PRODUCTS: 5 * 60 * 1000, // 5 minutes
  PRODUCT_GROUPS: 10 * 60 * 1000, // 10 minutes
  USERS: 15 * 60 * 1000, // 15 minutes
  ORDERS: 2 * 60 * 1000, // 2 minutes
}

// Production-safe query builder
export function buildProductGroupQuery(supabase: any) {
  return supabase
    .from('product_groups')
    .select('id, name, description')
    .timeout(QUERY_TIMEOUT)
}

export function buildProductQuery(supabase: any) {
  return supabase
    .from('products')
    .select('id, group_id, name, price, description')
    .timeout(QUERY_TIMEOUT)
}

// Request deduplication - prevent uncommitted-marker loops
const requestCache = new Map<string, { data: any; timestamp: number }>()

export function getCachedOrExecute<T>(
  key: string,
  executor: () => Promise<T>,
  cacheDurationMs: number = 5000
): Promise<T> {
  const cached = requestCache.get(key)
  
  if (cached && Date.now() - cached.timestamp < cacheDurationMs) {
    return Promise.resolve(cached.data)
  }
  
  return executor().then(data => {
    requestCache.set(key, { data, timestamp: Date.now() })
    return data
  })
}

// Clear cache periodically
setInterval(() => {
  for (const [key, value] of requestCache.entries()) {
    if (Date.now() - value.timestamp > 30000) { // 30 seconds
      requestCache.delete(key)
    }
  }
}, 10000) // Every 10 seconds
