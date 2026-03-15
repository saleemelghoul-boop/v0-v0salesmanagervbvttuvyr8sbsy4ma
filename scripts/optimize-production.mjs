#!/usr/bin/env node

/**
 * Production Optimization Script
 * Removes all console logs to prevent memory leaks and performance issues
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.join(__dirname, '..')

const FILES_TO_OPTIMIZE = [
  'lib/database.ts',
  'lib/notification-context.tsx',
  'lib/data-cache.ts',
  'components/service-worker-registration.tsx',
  'components/admin/manage-target-deductions-view.tsx',
  'components/admin/manage-products-view.tsx',
  'components/admin/manage-admins-view.tsx',
  'components/admin/download-report-button.tsx',
  'components/sales-rep/target-summary-view.tsx',
  'components/sales-rep/notifications-view.tsx',
  'components/sales-rep/my-orders-view.tsx',
  'components/sales-rep/manage-customers-view.tsx',
  'components/sales-rep/create-order-view.tsx',
  'components/admin/orders-management-view.tsx',
  'components/admin/messaging-hub.tsx',
  'components/admin/manage-reps-view.tsx',
  'components/admin/broadcast-message.tsx',
  'components/admin/manage-advances-view.tsx',
]

function removeConsoleLogs(content) {
  // Remove console.log, console.error, console.warn, console.debug statements
  // This regex captures the entire line including the statement
  return content
    .split('\n')
    .filter(line => {
      const trimmed = line.trim()
      // Skip lines that are console statements
      if (trimmed.startsWith('console.log(') ||
          trimmed.startsWith('console.error(') ||
          trimmed.startsWith('console.warn(') ||
          trimmed.startsWith('console.debug(')) {
        return false
      }
      return true
    })
    .join('\n')
}

function optimizeFile(filePath) {
  const fullPath = path.join(projectRoot, filePath)
  
  if (!fs.existsSync(fullPath)) {
    console.log(`⚠️  Skipped (not found): ${filePath}`)
    return
  }

  try {
    let content = fs.readFileSync(fullPath, 'utf-8')
    const originalLength = content.split('\n').length
    
    content = removeConsoleLogs(content)
    
    fs.writeFileSync(fullPath, content, 'utf-8')
    const newLength = content.split('\n').length
    const removed = originalLength - newLength
    
    console.log(`✅ Optimized: ${filePath} (Removed ${removed} lines)`)
  } catch (error) {
    console.error(`❌ Error optimizing ${filePath}:`, error.message)
  }
}

console.log('🚀 Starting Production Optimization...\n')

FILES_TO_OPTIMIZE.forEach(file => optimizeFile(file))

console.log('\n✨ Production optimization complete!')
console.log('📊 Summary: All console logs have been removed to reduce memory usage.')
