/**
 * Development Environment Configuration
 * 
 * This configuration is optimized for local development and testing.
 * All settings are tuned for the best developer experience.
 */

export const CONFIG = {
  // Server configuration
  API_BASE_URL: 'http://localhost:3001/api',
  
  // Network configuration
  NETWORK: {
    TIMEOUT: 15000, // 15 seconds for better debugging
    RETRY_ATTEMPTS: 3,
    RETRY_DELAY: 1000, // 1 second between retries
    CONNECTION_CHECK_INTERVAL: 30000, // Check connectivity every 30 seconds
  },
  
  // Analytics configuration (disabled in development for privacy)
  ANALYTICS: {
    SENTRY_DSN: '', // Add your development Sentry DSN
    POSTHOG_API_KEY: '', // Add your development PostHog API key
    POSTHOG_HOST: 'https://app.posthog.com',
    ENABLED: false, // Disabled in development
  },
  
  // RevenueCat configuration
  REVENUE_CAT: {
    API_KEY: '', // Add your development RevenueCat API key
    ENABLED: false, // Disabled in development to avoid test purchases
  },
  
  // Environment metadata
  ENVIRONMENT: 'development' as const,
  DEBUG: true,
  VERBOSE_LOGGING: true,
  
  // Feature flags optimized for development
  FEATURES: {
    ANALYTICS_ENABLED: false, // Disabled in dev
    CRASH_REPORTING_ENABLED: false, // Disabled in dev
    PREMIUM_FEATURES_ENABLED: true, // Enabled for testing
    VOICE_INPUT_ENABLED: true,
    LOCATION_REMINDERS_ENABLED: true,
    CALENDAR_INTEGRATION_ENABLED: true,
    OFFLINE_MODE_ENABLED: true,
    DEVELOPMENT_MENU_ENABLED: true, // Dev-only feature
    AUTO_SYNC_ENABLED: true,
  },
  
  // Sync configuration optimized for development
  SYNC: {
    AUTO_SYNC_INTERVAL: 15000, // 15 seconds for faster feedback
    RETRY_ATTEMPTS: 3,
    TIMEOUT: 10000, // 10 seconds
    BATCH_SIZE: 50, // Smaller batches for easier debugging
    ENABLE_BACKGROUND_SYNC: true,
  },
  
  // Subscription configuration
  SUBSCRIPTION: {
    PRODUCT_IDS: {
      MONTHLY: 'dontforget_pro_monthly_dev',
      YEARLY: 'dontforget_pro_yearly_dev',
    },
    ENTITLEMENT_ID: 'pro',
    SANDBOX_MODE: true, // Use sandbox for development
  },
  
  // Storage configuration
  STORAGE: {
    ENABLE_ENCRYPTION: false, // Disabled for easier debugging
    CACHE_DURATION: 300000, // 5 minutes
    MAX_CACHE_SIZE: 10 * 1024 * 1024, // 10MB
  },
  
  // UI configuration
  UI: {
    ANIMATION_DURATION: 200, // Faster animations for development
    SHOW_DEBUG_INFO: true,
    ENABLE_DEV_TOOLS: true,
  },
  
  // Development utilities
  DEV_TOOLS: {
    SHOW_NETWORK_INDICATOR: true,
    SHOW_FPS_COUNTER: false, // Set to true if needed
    ENABLE_FLIP_PER: false, // Set to true for layout debugging
    LOG_LEVEL: 'debug' as const,
  },
};