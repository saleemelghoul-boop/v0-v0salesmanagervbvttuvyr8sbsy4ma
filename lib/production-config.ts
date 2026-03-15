/**
 * Production Configuration
 * يحتوي على جميع الإعدادات المحسّنة للنسخة النهائية
 */

export const PRODUCTION_CONFIG = {
  // ============================================
  // Network & API Settings
  // ============================================
  network: {
    // Request timeouts (in milliseconds)
    timeouts: {
      standard: 5000, // 5 seconds - معظم الـ queries
      long: 15000, // 15 seconds - bulk operations
      upload: 30000, // 30 seconds - file uploads
    },

    // Retry policy
    retries: {
      maxAttempts: 1, // محاولة واحدة فقط بـ production
      delayMs: 1000, // 1 second بين المحاولات
      backoffMultiplier: 2, // exponential backoff
    },

    // Caching strategy
    cache: {
      defaultTTL: 5000, // 5 seconds - معظم البيانات
      productsTTL: 10000, // 10 seconds - المنتجات
      usersTTL: 15000, // 15 seconds - المستخدمين
      cleanupInterval: 10000, // نظف cache كل 10 ثوانٍ
    },

    // Deduplication
    deduplication: {
      enabled: true,
      windowMs: 2000, // نافذة 2 ثانية لـ deduplication
    },
  },

  // ============================================
  // Database Settings
  // ============================================
  database: {
    // Table names (match Supabase)
    tables: {
      users: "users",
      products: "products",
      productGroups: "product_groups",
      orders: "orders",
      orderItems: "order_items",
      customers: "customers",
      notifications: "notifications",
      broadcastMessages: "broadcast_messages",
      yearlyTargets: "yearly_targets",
      targetDeductions: "target_deductions",
    },

    // Query optimization
    queries: {
      batchSize: 100, // عدد النتائج المسترجعة دفعة واحدة
      maxRetries: 1, // محاولة واحدة فقط
      enableLogging: false, // بدون logging في production
    },

    // Connection pooling
    pooling: {
      maxConnections: 10,
      idleTimeout: 30000, // 30 seconds
    },
  },

  // ============================================
  // Session Management
  // ============================================
  session: {
    // Session duration
    durationMs: 7 * 24 * 60 * 60 * 1000, // 7 days
    
    // Storage keys
    storageKey: "sales_current_user",
    expiryKey: "sales_session_expiry",

    // Refresh strategy
    refreshBefore: 1 * 24 * 60 * 60 * 1000, // احفظ قبل يوم واحد
  },

  // ============================================
  // Performance Settings
  // ============================================
  performance: {
    // Polling intervals (in milliseconds)
    polling: {
      notifications: 5 * 60 * 1000, // 5 minutes - للإشعارات
      status: 10 * 60 * 1000, // 10 minutes - للحالة
      broadcast: 10 * 60 * 1000, // 10 minutes - الرسائل
    },

    // Memory management
    memory: {
      maxCacheSize: 50, // maximum cache entries
      enableCompression: true, // ضغط البيانات المكبرة
    },

    // CPU optimization
    cpu: {
      enableWorkers: true, // استخدم Web Workers إن أمكن
      batchProcessing: true, // معالجة البيانات على دفعات
    },
  },

  // ============================================
  // Logging & Monitoring
  // ============================================
  logging: {
    // Console output
    console: {
      enabled: false, // بدون console logs في production
      level: "error", // فقط أخطاء فقط
    },

    // Error tracking
    errorTracking: {
      enabled: false, // يمكن تفعيل في المستقبل مع Sentry
      sampleRate: 0.1, // 10% من الأخطاء
    },

    // Performance monitoring
    monitoring: {
      enabled: false, // يمكن تفعيل في المستقبل مع analytics
      trackNetworkTiming: false,
      trackRenderTiming: false,
    },
  },

  // ============================================
  // Security Settings
  // ============================================
  security: {
    // Password policy
    password: {
      minLength: 6,
      requireNumbers: false,
      requireSpecialChars: false,
    },

    // Rate limiting
    rateLimiting: {
      enabled: true,
      requestsPerMinute: 100, // 100 request/min per user
    },

    // CORS settings
    cors: {
      enabled: true,
      allowedOrigins: ["https://vercel.app", "https://localhost:3000"],
    },

    // SSL/TLS
    ssl: {
      enforced: true,
      minVersion: "TLSv1.2",
    },
  },

  // ============================================
  // UI/UX Settings
  // ============================================
  ui: {
    // Toast notifications
    notifications: {
      autoCloseDuration: 3000, // 3 seconds
      maxVisible: 3, // max 3 notifications at once
    },

    // Loading states
    loading: {
      debounceMs: 300, // show loader after 300ms
      minDurationMs: 500, // show for minimum 500ms
    },

    // Error handling
    errorHandling: {
      showDetails: false, // don't show technical details
      userFriendlyMessages: true, // use simple language
    },
  },

  // ============================================
  // Feature Flags
  // ============================================
  features: {
    authentication: true,
    productManagement: true,
    orderManagement: true,
    customerManagement: true,
    reportGeneration: true,
    broadcastMessaging: true,
    targetTracking: true,
    offlineSupport: true,
    pushNotifications: false, // تفعيل عند الحاجة
    analytics: false, // تفعيل عند الحاجة
  },

  // ============================================
  // Build Configuration
  // ============================================
  build: {
    // Environment
    environment: "production",
    
    // Source maps
    sourceMaps: false, // بدون source maps في production
    
    // Optimization
    optimization: {
      minification: true,
      compression: true,
      treeshaking: true,
    },

    // Bundle size
    bundleAnalysis: false,
  },

  // ============================================
  // Feature Toggles - للتحكم السريع
  // ============================================
  toggles: {
    // Enable/Disable caching
    enableCache: true,
    
    // Enable/Disable request deduplication
    enableDedup: true,
    
    // Enable/Disable error recovery
    enableRecovery: true,
    
    // Enable/Disable offline mode
    enableOffline: true,
  },
}

// ============================================
// Export default config
// ============================================
export default PRODUCTION_CONFIG

// ============================================
// Helper functions
// ============================================

export function getTimeout(type: "standard" | "long" | "upload" = "standard"): number {
  return PRODUCTION_CONFIG.network.timeouts[type]
}

export function getCacheTTL(dataType: "products" | "users" | "default" = "default"): number {
  const cache = PRODUCTION_CONFIG.network.cache
  
  switch (dataType) {
    case "products":
      return cache.productsTTL
    case "users":
      return cache.usersTTL
    default:
      return cache.defaultTTL
  }
}

export function isProductionMode(): boolean {
  return PRODUCTION_CONFIG.build.environment === "production"
}

export function shouldLog(): boolean {
  return PRODUCTION_CONFIG.logging.console.enabled
}

export function isFeatureEnabled(feature: keyof typeof PRODUCTION_CONFIG.features): boolean {
  return PRODUCTION_CONFIG.features[feature]
}

export function isToggleEnabled(toggle: keyof typeof PRODUCTION_CONFIG.toggles): boolean {
  return PRODUCTION_CONFIG.toggles[toggle]
}
