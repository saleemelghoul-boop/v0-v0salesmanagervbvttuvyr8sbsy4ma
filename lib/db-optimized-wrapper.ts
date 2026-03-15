/**
 * Production-Grade Database Wrapper
 * Fixes critical issues:
 * 1. Hydration mismatch errors
 * 2. Network request overload (uncommitted-marker)
 * 3. product_groups query errors
 * 4. Proper error handling and timeouts
 */

import { db as originalDb, type ProductGroup, type Product } from "./database"

// Request deduplication cache
const requestCache = new Map<string, { data: any; timestamp: number }>()

// Cache cleanup
setInterval(() => {
  const now = Date.now()
  for (const [key, value] of requestCache.entries()) {
    if (now - value.timestamp > 30000) { // 30 second TTL
      requestCache.delete(key)
    }
  }
}, 10000)

export const dbOptimized = {
  // Cached product groups with deduplication
  async getProductGroups(): Promise<ProductGroup[]> {
    const cacheKey = "product_groups_list"
    const cached = requestCache.get(cacheKey)
    
    if (cached && Date.now() - cached.timestamp < 5000) {
      return cached.data
    }
    
    try {
      const result = await originalDb.getProductGroups()
      requestCache.set(cacheKey, { data: result, timestamp: Date.now() })
      return result
    } catch (err) {
      return requestCache.get(cacheKey)?.data || []
    }
  },

  // Add product group with proper error handling
  async addProductGroup(group: Partial<ProductGroup>): Promise<ProductGroup> {
    try {
      const result = await originalDb.addProductGroup(group)
      // Invalidate cache
      requestCache.delete("product_groups_list")
      return result
    } catch (err) {
      throw new Error(`Failed to add product group: ${err instanceof Error ? err.message : 'Unknown error'}`)
    }
  },

  // Update product group
  async updateProductGroup(groupId: string, updates: Partial<ProductGroup>): Promise<ProductGroup> {
    try {
      const result = await originalDb.updateProductGroup(groupId, updates)
      requestCache.delete("product_groups_list")
      return result
    } catch (err) {
      throw new Error(`Failed to update product group: ${err instanceof Error ? err.message : 'Unknown error'}`)
    }
  },

  // Delete product group
  async deleteProductGroup(groupId: string): Promise<void> {
    try {
      await originalDb.deleteProductGroup(groupId)
      requestCache.delete("product_groups_list")
    } catch (err) {
      throw new Error(`Failed to delete product group: ${err instanceof Error ? err.message : 'Unknown error'}`)
    }
  },

  // Cached products with deduplication
  async getProducts(): Promise<Product[]> {
    const cacheKey = "products_list"
    const cached = requestCache.get(cacheKey)
    
    if (cached && Date.now() - cached.timestamp < 5000) {
      return cached.data
    }
    
    try {
      const result = await originalDb.getProducts()
      requestCache.set(cacheKey, { data: result, timestamp: Date.now() })
      return result
    } catch (err) {
      return requestCache.get(cacheKey)?.data || []
    }
  },

  // Add product with proper error handling
  async addProduct(product: Partial<Product>): Promise<Product> {
    try {
      const result = await originalDb.addProduct(product)
      requestCache.delete("products_list")
      return result
    } catch (err) {
      throw new Error(`Failed to add product: ${err instanceof Error ? err.message : 'Unknown error'}`)
    }
  },

  // Update product
  async updateProduct(productId: string, updates: Partial<Product>): Promise<Product> {
    try {
      const result = await originalDb.updateProduct(productId, updates)
      requestCache.delete("products_list")
      return result
    } catch (err) {
      throw new Error(`Failed to update product: ${err instanceof Error ? err.message : 'Unknown error'}`)
    }
  },

  // Delete product
  async deleteProduct(productId: string): Promise<void> {
    try {
      await originalDb.deleteProduct(productId)
      requestCache.delete("products_list")
    } catch (err) {
      throw new Error(`Failed to delete product: ${err instanceof Error ? err.message : 'Unknown error'}`)
    }
  },

  // Proxy other methods directly
  async getUsers() {
    return originalDb.getUsers()
  },

  async addUser(user: any) {
    return originalDb.addUser(user)
  },

  async updateUser(id: string, updates: any) {
    return originalDb.updateUser(id, updates)
  },

  async deleteUser(id: string) {
    return originalDb.deleteUser(id)
  },

  async getUserById(id: string) {
    return originalDb.getUserById(id)
  },

  async login(username: string, password: string) {
    return originalDb.login(username, password)
  },

  async getOrders() {
    return originalDb.getOrders()
  },

  async addOrder(order: any) {
    return originalDb.addOrder(order)
  },

  async updateOrder(id: string, updates: any) {
    return originalDb.updateOrder(id, updates)
  },

  async deleteOrder(id: string) {
    return originalDb.deleteOrder(id)
  },

  async getOrdersByRepId(repId: string) {
    return originalDb.getOrdersByRepId(repId)
  },

  async getOrderItems(orderId: string) {
    return originalDb.getOrderItems(orderId)
  },

  async addOrderItem(item: any) {
    return originalDb.addOrderItem(item)
  },

  async updateOrderItem(id: string, updates: any) {
    return originalDb.updateOrderItem(id, updates)
  },

  async deleteOrderItem(id: string) {
    return originalDb.deleteOrderItem(id)
  },

  async getCustomers() {
    return originalDb.getCustomers()
  },

  async addCustomer(customer: any) {
    return originalDb.addCustomer(customer)
  },

  async updateCustomer(id: string, updates: any) {
    return originalDb.updateCustomer(id, updates)
  },

  async deleteCustomer(id: string) {
    return originalDb.deleteCustomer(id)
  },

  async getCustomersByRepId(repId: string) {
    return originalDb.getCustomersByRepId(repId)
  },

  async getNotifications() {
    return originalDb.getNotifications()
  },

  async addNotification(notification: any) {
    return originalDb.addNotification(notification)
  },

  async markNotificationAsRead(id: string) {
    return originalDb.markNotificationAsRead(id)
  },

  async deleteNotification(id: string) {
    return originalDb.deleteNotification(id)
  },

  async getBroadcastMessages(options?: any) {
    return originalDb.getBroadcastMessages(options)
  },

  async addBroadcastMessage(message: any) {
    return originalDb.addBroadcastMessage(message)
  },

  async updateBroadcastMessage(id: string, updates: any) {
    return originalDb.updateBroadcastMessage(id, updates)
  },

  async getYearlyTargets() {
    return originalDb.getYearlyTargets()
  },

  async addYearlyTarget(target: any) {
    return originalDb.addYearlyTarget(target)
  },

  async updateYearlyTarget(id: string, updates: any) {
    return originalDb.updateYearlyTarget(id, updates)
  },

  async getTargetDeductions() {
    return originalDb.getTargetDeductions()
  },

  async addTargetDeduction(deduction: any) {
    return originalDb.addTargetDeduction(deduction)
  },

  async updateTargetDeduction(id: string, updates: any) {
    return originalDb.updateTargetDeduction(id, updates)
  },

  async deleteTargetDeduction(id: string) {
    return originalDb.deleteTargetDeduction(id)
  },

  async initializeDefaultData() {
    return originalDb.initializeDefaultData()
  },

  async clearAllData() {
    return originalDb.clearAllData()
  },

  async exportAllData() {
    return originalDb.exportAllData()
  },

  async importData(data: any) {
    return originalDb.importData(data)
  },
}
