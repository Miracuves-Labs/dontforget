import * as Sentry from '@sentry/react-native';
import { PostHog } from 'posthog-react-native';

export interface AnalyticsEvent {
  name: string;
  properties?: Record<string, any>;
}

export interface UserProperties {
  userId?: string;
  email?: string;
  name?: string;
  subscription?: 'free' | 'pro';
  [key: string]: any;
}

export class AnalyticsService {
  private static instance: AnalyticsService;
  private sentryInitialized = false;
  private posthogInitialized = false;
  private posthog: PostHog | null = null;

  private constructor() {}

  static getInstance(): AnalyticsService {
    if (!AnalyticsService.instance) {
      AnalyticsService.instance = new AnalyticsService();
    }
    return AnalyticsService.instance;
  }

  // Initialize Sentry for crash reporting
  initializeSentry(dsn: string, environment: string = 'development'): void {
    if (this.sentryInitialized) {return;}

    try {
      Sentry.init({
        dsn,
        environment,
        tracesSampleRate: 1.0,
        debug: __DEV__, // Enable debug mode in development
        beforeSend: (event) => {
          // Optionally filter or modify events before sending
          return event;
        },
      });

      this.sentryInitialized = true;
      console.log('Sentry initialized successfully');
    } catch (error) {
      console.error('Failed to initialize Sentry:', error);
    }
  }

  // Initialize PostHog for product analytics
  async initializePostHog(apiKey: string, host: string = 'https://app.posthog.com'): Promise<void> {
    if (this.posthogInitialized) {return;}

    try {
      this.posthog = new PostHog(apiKey, {
        host,
      });

      this.posthogInitialized = true;
      console.log('PostHog initialized successfully');
    } catch (error) {
      console.error('Failed to initialize PostHog:', error);
    }
  }

  // Set user properties for both services
  identifyUser(properties: UserProperties): void {
    if (this.sentryInitialized && properties.userId) {
      Sentry.setUser({
        id: properties.userId,
        email: properties.email ?? undefined,
        username: properties.name ?? undefined,
      });
    }

    if (this.posthogInitialized && this.posthog && properties.userId) {
      this.posthog.identify(properties.userId, properties);
    }
  }

  // Track custom events
  track(event: AnalyticsEvent): void {
    if (this.posthogInitialized && this.posthog) {
      this.posthog.capture(event.name, event.properties);
    }

    // Also add breadcrumb to Sentry for better error context
    if (this.sentryInitialized) {
      Sentry.addBreadcrumb({
        message: event.name,
        category: 'analytics',
        level: 'info',
        data: event.properties ?? {},
      });
    }
  }

  // Screen tracking
  trackScreen(screenName: string, properties?: Record<string, any>): void {
    this.track({
      name: 'Screen Viewed',
      properties: {
        screen: screenName,
        ...properties,
      },
    });

    if (this.posthogInitialized && this.posthog) {
      void this.posthog.screen(screenName, properties);
    }
  }

  // Error reporting to Sentry
  reportError(error: Error, context?: Record<string, any>): void {
    if (this.sentryInitialized) {
      if (context) {
        Sentry.withScope((scope) => {
          Object.entries(context).forEach(([key, value]) => {
            scope.setContext(key, value);
          });
          Sentry.captureException(error);
        });
      } else {
        Sentry.captureException(error);
      }
    }
  }

  // Log custom messages to Sentry
  logMessage(message: string, level: 'info' | 'warning' | 'error' = 'info'): void {
    if (this.sentryInitialized) {
      Sentry.captureMessage(message, level);
    }
  }

  // Set custom tags
  setTag(key: string, value: string): void {
    if (this.sentryInitialized) {
      Sentry.setTag(key, value);
    }
  }

  // Set custom context
  setContext(key: string, context: Record<string, any>): void {
    if (this.sentryInitialized) {
      Sentry.setContext(key, context);
    }
  }

  // Convenience methods for common app events
  trackSignIn(method: 'apple' | 'google'): void {
    this.track({
      name: 'User Signed In',
      properties: { method },
    });
  }

  trackSignOut(): void {
    this.track({
      name: 'User Signed Out',
    });
  }

  trackTaskCreated(listId: string): void {
    this.track({
      name: 'Task Created',
      properties: { listId },
    });
  }

  trackTaskCompleted(taskId: string): void {
    this.track({
      name: 'Task Completed',
      properties: { taskId },
    });
  }

  trackListCreated(): void {
    this.track({
      name: 'List Created',
    });
  }

  trackReminderSet(type: 'time' | 'location'): void {
    this.track({
      name: 'Reminder Set',
      properties: { type },
    });
  }

  trackSyncCompleted(success: boolean, duration?: number): void {
    this.track({
      name: 'Sync Completed',
      properties: { success, duration },
    });
  }

  trackPurchase(productId: string, price?: number): void {
    this.track({
      name: 'Purchase Made',
      properties: { productId, price },
    });

    // Also send to PostHog as a conversion event
    if (this.posthogInitialized && this.posthog) {
      this.posthog.capture('$purchase', {
        product: productId,
        amount: price ?? 0,
      });
    }
  }

  trackSubscriptionStatusChanged(status: 'active' | 'inactive' | 'cancelled'): void {
    this.track({
      name: 'Subscription Status Changed',
      properties: { status },
    });
  }

  // Clear user data on logout
  clearUser(): void {
    if (this.sentryInitialized) {
      Sentry.setUser(null);
    }

    if (this.posthogInitialized && this.posthog) {
      this.posthog.reset();
    }
  }
}