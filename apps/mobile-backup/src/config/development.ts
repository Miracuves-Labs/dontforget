// Development environment configuration
export const CONFIG = {
  // Server configuration
  API_BASE_URL: 'http://localhost:3000/api',
  
  // Analytics configuration
  SENTRY_DSN: '', // Add your development Sentry DSN
  POSTHOG_API_KEY: '', // Add your development PostHog API key
  POSTHOG_HOST: 'https://app.posthog.com',
  
  // RevenueCat configuration
  REVENUE_CAT_API_KEY: '', // Add your development RevenueCat API key
  
  // Environment
  ENVIRONMENT: 'development' as const,
  
  // Feature flags
  FEATURES: {
    ANALYTICS_ENABLED: true,
    CRASH_REPORTING_ENABLED: true,
    PREMIUM_FEATURES_ENABLED: true,
    VOICE_INPUT_ENABLED: true,
    LOCATION_REMINDERS_ENABLED: true,
    CALENDAR_INTEGRATION_ENABLED: true,
  },
  
  // Sync configuration
  SYNC: {
    AUTO_SYNC_INTERVAL: 30000, // 30 seconds
    RETRY_ATTEMPTS: 3,
    TIMEOUT: 10000, // 10 seconds
  },
  
  // Subscription configuration
  SUBSCRIPTION: {
    PRODUCT_IDS: {
      MONTHLY: 'dontforget_pro_monthly',
      YEARLY: 'dontforget_pro_yearly',
    },
    ENTITLEMENT_ID: 'pro',
  },
};