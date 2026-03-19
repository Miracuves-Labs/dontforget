// Production environment configuration
export const CONFIG = {
  // Server configuration
  API_BASE_URL: 'https://api.dontforget.app',
  
  // Analytics configuration
  SENTRY_DSN: '', // Add your production Sentry DSN
  POSTHOG_API_KEY: '', // Add your production PostHog API key
  POSTHOG_HOST: 'https://app.posthog.com',
  
  // RevenueCat configuration
  REVENUE_CAT_API_KEY: '', // Add your production RevenueCat API key
  
  // Environment
  ENVIRONMENT: 'production' as const,
  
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
    AUTO_SYNC_INTERVAL: 60000, // 1 minute
    RETRY_ATTEMPTS: 5,
    TIMEOUT: 15000, // 15 seconds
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