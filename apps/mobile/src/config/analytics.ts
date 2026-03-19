export const ANALYTICS_EVENTS = {
  APP_STARTED: 'App Started',
  APP_BACKGROUNDED: 'App Backgrounded',
  APP_FOREGROUNDED: 'App Foregrounded',
  SCREEN_VIEWED: 'Screen Viewed',
  USER_SIGNED_IN: 'User Signed In',
  USER_SIGNED_OUT: 'User Signed Out',
  TASK_CREATED: 'Task Created',
  TASK_COMPLETED: 'Task Completed',
  LIST_CREATED: 'List Created',
  REMINDER_SET: 'Reminder Set',
  SYNC_COMPLETED: 'Sync Completed',
  PURCHASE_MADE: 'Purchase Made',
  SUBSCRIPTION_STATUS_CHANGED: 'Subscription Status Changed',
  POSTHOG_PURCHASE: '$purchase',
} as const;

export const USER_PROPERTY_KEYS = {
  USER_ID: 'userId',
  SUBSCRIPTION: 'subscription',
  ENVIRONMENT: 'environment',
  PLATFORM: 'platform',
  APP_VERSION: 'appVersion',
  BUILD_NUMBER: 'buildNumber',
  ANALYTICS_CONSENT: 'analyticsConsent',
  CRASH_REPORTING_CONSENT: 'crashReportingConsent',
} as const;

export type AnalyticsEventName =
  (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS];
export type UserPropertyKey =
  (typeof USER_PROPERTY_KEYS)[keyof typeof USER_PROPERTY_KEYS];

export interface AnalyticsEventPayload {
  name: AnalyticsEventName;
  properties?: Record<string, AnalyticsValue>;
}

export interface AnalyticsUserProperties {
  userId?: string;
  subscription?: 'free' | 'pro';
  environment?: 'development' | 'staging' | 'production';
  platform?: 'ios' | 'android';
  appVersion?: string;
  buildNumber?: string;
  analyticsConsent?: boolean;
  crashReportingConsent?: boolean;
}

type AnalyticsValue = string | number | boolean | null | undefined;

const REDACTED_PROPERTY_KEYS = new Set([
  'password',
  'token',
  'access_token',
  'refresh_token',
  'authorization',
  'auth',
  'secret',
  'card_number',
  'cvv',
]);

const MAX_STRING_LENGTH = 200;

export function sanitizeEventProperties(
  properties: Record<string, AnalyticsValue> = {},
): Record<string, AnalyticsValue> {
  const sanitized: Record<string, AnalyticsValue> = {};

  for (const [key, value] of Object.entries(properties)) {
    const normalizedKey = key.toLowerCase();
    if (REDACTED_PROPERTY_KEYS.has(normalizedKey)) {
      continue;
    }

    if (value === undefined) {
      continue;
    }

    if (typeof value === 'string') {
      sanitized[key] = value.slice(0, MAX_STRING_LENGTH);
      continue;
    }

    sanitized[key] = value;
  }

  return sanitized;
}

export function createAnalyticsEvent(
  name: AnalyticsEventName,
  properties?: Record<string, AnalyticsValue>,
): AnalyticsEventPayload {
  if (!properties) {
    return { name };
  }

  return {
    name,
    properties: sanitizeEventProperties(properties),
  };
}

export const trackingHelpers = {
  appStarted: (): AnalyticsEventPayload =>
    createAnalyticsEvent(ANALYTICS_EVENTS.APP_STARTED),
  appBackgrounded: (): AnalyticsEventPayload =>
    createAnalyticsEvent(ANALYTICS_EVENTS.APP_BACKGROUNDED),
  appForegrounded: (): AnalyticsEventPayload =>
    createAnalyticsEvent(ANALYTICS_EVENTS.APP_FOREGROUNDED),
  screenViewed: (
    screen: string,
    properties?: Record<string, AnalyticsValue>,
  ): AnalyticsEventPayload =>
    createAnalyticsEvent(ANALYTICS_EVENTS.SCREEN_VIEWED, {
      screen,
      ...properties,
    }),
  userSignedIn: (method: 'apple' | 'google'): AnalyticsEventPayload =>
    createAnalyticsEvent(ANALYTICS_EVENTS.USER_SIGNED_IN, { method }),
  userSignedOut: (): AnalyticsEventPayload =>
    createAnalyticsEvent(ANALYTICS_EVENTS.USER_SIGNED_OUT),
  taskCreated: (listId: string): AnalyticsEventPayload =>
    createAnalyticsEvent(ANALYTICS_EVENTS.TASK_CREATED, { listId }),
  taskCompleted: (taskId: string): AnalyticsEventPayload =>
    createAnalyticsEvent(ANALYTICS_EVENTS.TASK_COMPLETED, { taskId }),
  listCreated: (): AnalyticsEventPayload =>
    createAnalyticsEvent(ANALYTICS_EVENTS.LIST_CREATED),
  reminderSet: (type: 'time' | 'location'): AnalyticsEventPayload =>
    createAnalyticsEvent(ANALYTICS_EVENTS.REMINDER_SET, { type }),
  syncCompleted: (success: boolean, duration?: number): AnalyticsEventPayload =>
    createAnalyticsEvent(ANALYTICS_EVENTS.SYNC_COMPLETED, {
      success,
      duration,
    }),
  purchaseMade: (productId: string, price?: number): AnalyticsEventPayload =>
    createAnalyticsEvent(ANALYTICS_EVENTS.PURCHASE_MADE, { productId, price }),
  subscriptionStatusChanged: (
    status: 'active' | 'inactive' | 'cancelled',
  ): AnalyticsEventPayload =>
    createAnalyticsEvent(ANALYTICS_EVENTS.SUBSCRIPTION_STATUS_CHANGED, {
      status,
    }),
  posthogPurchase: (product: string, amount: number): AnalyticsEventPayload =>
    createAnalyticsEvent(ANALYTICS_EVENTS.POSTHOG_PURCHASE, {
      product,
      amount,
    }),
};
