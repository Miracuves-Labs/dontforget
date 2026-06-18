import { AuthService } from './AuthService';
import { SyncService } from './SyncService';
import { SubscriptionService } from './SubscriptionService';
import { AnalyticsService } from './AnalyticsService';

export interface AppConfig {
  // Server configuration
  apiBaseUrl: string;
  
  // Analytics configuration
  sentryDsn?: string;
  posthogApiKey?: string;
  posthogHost?: string;
  
  // RevenueCat configuration
  revenueCatApiKey?: string;
  
  // Environment
  environment: 'development' | 'staging' | 'production';
}

export class AppConfigService {
  private static instance: AppConfigService;
  private config: AppConfig;
  private initialized = false;

  private constructor() {
    // Default configuration
    this.config = {
      apiBaseUrl: __DEV__ ? 'http://localhost:3000/api' : 'https://your-production-server.com/api',
      environment: __DEV__ ? 'development' : 'production',
    };
  }

  static getInstance(): AppConfigService {
    if (!AppConfigService.instance) {
      AppConfigService.instance = new AppConfigService();
    }
    return AppConfigService.instance;
  }

  async initialize(config: Partial<AppConfig> = {}): Promise<void> {
    if (this.initialized) {return;}

    // Merge provided config with defaults
    this.config = { ...this.config, ...config };

    try {
      // Initialize all services
      await this.initializeServices();
      
      this.initialized = true;
      console.log('App configuration initialized successfully');
    } catch (error) {
      console.error('Failed to initialize app configuration:', error);
      throw error;
    }
  }

  private async initializeServices(): Promise<void> {
    const promises: Promise<void>[] = [];

    // Initialize Analytics (Sentry)
    if (this.config.sentryDsn) {
      const analyticsService = AnalyticsService.getInstance();
      analyticsService.initializeSentry(this.config.sentryDsn, this.config.environment);
    }

    // Initialize Analytics (PostHog)
    if (this.config.posthogApiKey) {
      const analyticsService = AnalyticsService.getInstance();
      promises.push(
        analyticsService.initializePostHog(
          this.config.posthogApiKey,
          this.config.posthogHost
        )
      );
    }

    // Initialize RevenueCat
    if (this.config.revenueCatApiKey) {
      const subscriptionService = SubscriptionService.getInstance();
      promises.push(subscriptionService.initialize(this.config.revenueCatApiKey));
    }

    // Wait for all async initializations
    await Promise.all(promises);
  }

  getConfig(): AppConfig {
    return { ...this.config };
  }

  updateConfig(updates: Partial<AppConfig>): void {
    this.config = { ...this.config, ...updates };
  }

  // Convenience methods to get service instances
  getAuthService(): AuthService {
    return AuthService.getInstance();
  }

  getSyncService(): SyncService {
    return SyncService.getInstance();
  }

  getSubscriptionService(): SubscriptionService {
    return SubscriptionService.getInstance();
  }

  getAnalyticsService(): AnalyticsService {
    return AnalyticsService.getInstance();
  }

  // App lifecycle methods
  async onAppStart(): Promise<void> {
    const analyticsService = this.getAnalyticsService();
    analyticsService.track({ name: 'App Started' });
  }

  async onAppBackground(): Promise<void> {
    const analyticsService = this.getAnalyticsService();
    analyticsService.track({ name: 'App Backgrounded' });
  }

  async onAppForeground(): Promise<void> {
    const analyticsService = this.getAnalyticsService();
    analyticsService.track({ name: 'App Foregrounded' });

    // Trigger sync when app comes to foreground
    const authService = this.getAuthService();
    if (authService.isAuthenticated()) {
      void this.performBackgroundSync();
    }
  }

  private async performBackgroundSync(): Promise<void> {
    try {
      const syncService = this.getSyncService();
      const analyticsService = this.getAnalyticsService();
      
      const startTime = Date.now();
      
      // Get local data (this would be implemented based on your local storage)
      const localData = {
        lists: [], // Get from local storage
        tasks: [], // Get from local storage
        reminders: [], // Get from local storage
      };

      const result = await syncService.performFullSync(localData);
      const duration = Date.now() - startTime;

      analyticsService.trackSyncCompleted(result.success, duration);

      if (!result.success) {
        analyticsService.reportError(
          new Error(`Sync failed: ${result.error}`),
          { context: 'background_sync' }
        );
      }
    } catch (error) {
      const analyticsService = this.getAnalyticsService();
      analyticsService.reportError(
        error instanceof Error ? error : new Error('Unknown sync error'),
        { context: 'background_sync' }
      );
    }
  }

  // User authentication flow integration
  async signInUser(provider: 'apple' | 'google', token: string): Promise<{ success: boolean; error?: string }> {
    try {
      const authService = this.getAuthService();
      const analyticsService = this.getAnalyticsService();
      const subscriptionService = this.getSubscriptionService();

      // Authenticate user
      const authResult = provider === 'apple' 
        ? await authService.signInWithApple(token)
        : await authService.signInWithGoogle(token);

      if (!authResult.success) {
        return { success: false, error: authResult.error || 'Authentication failed' };
      }

      const user = authResult.data?.user;

      if (!user) {
        return { success: false, error: 'Authentication returned no user data' };
      }

      // Set user in analytics
      analyticsService.identifyUser({
        userId: user.id,
        email: user.email,
        name: user.name,
      });

      // Set user in subscription service
      if (this.config.revenueCatApiKey) {
        await subscriptionService.setUserIdentifier(user.id);
        
        // Check subscription status
        const subscriptionStatus = await subscriptionService.getSubscriptionStatus();
        analyticsService.identifyUser({
          userId: user.id,
          email: user.email,
          name: user.name,
          subscription: subscriptionStatus.isPro ? 'pro' : 'free',
        });
      }

      // Track sign in
      analyticsService.trackSignIn(provider);

      // Perform initial sync
      void this.performBackgroundSync();

      return { success: true };
    } catch (error) {
      const analyticsService = this.getAnalyticsService();
      analyticsService.reportError(
        error instanceof Error ? error : new Error('Sign in failed'),
        { provider }
      );
      
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Sign in failed' 
      };
    }
  }

  async signOutUser(): Promise<void> {
    const authService = this.getAuthService();
    const analyticsService = this.getAnalyticsService();
    const subscriptionService = this.getSubscriptionService();

    // Track sign out
    analyticsService.trackSignOut();

    // Sign out from all services
    authService.signOut();
    analyticsService.clearUser();
    
    if (this.config.revenueCatApiKey) {
      await subscriptionService.logOut();
    }

    // Clear local sync data
    const syncService = this.getSyncService();
    syncService.setLastSyncAt(null);
  }

  isInitialized(): boolean {
    return this.initialized;
  }
}