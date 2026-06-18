/**
 * ContextPermissionManager - Unified permission management for context features
 * 
 * Features:
 * - Centralized permission management for location, calendar, and voice
 * - User-friendly permission flows with clear explanations
 * - Graceful degradation when permissions are denied
 * - Settings deep-linking for blocked permissions
 * - Permission status caching and monitoring
 */

import { Alert, Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Result } from '@dontforget/shared';
import { success, error, DatabaseError } from '@dontforget/shared';
import { locationService } from './LocationService';
import { calendarService } from './CalendarService';
import { voiceService } from './VoiceService';
import type { LocationPermissionStatus } from './LocationService';
import type { VoicePermissionStatus } from './VoiceService';

export interface ContextPermissions {
  location: LocationPermissionStatus;
  voice: VoicePermissionStatus;
  calendar: {
    google: boolean;
    microsoft: boolean;
  };
}

export interface PermissionFeature {
  id: 'location' | 'voice' | 'calendar';
  name: string;
  description: string;
  icon: string;
  isEnabled: boolean;
  isRequired: boolean;
  permissions: string[];
}

export interface PermissionOnboardingStep {
  feature: PermissionFeature;
  title: string;
  description: string;
  benefitPoints: string[];
  privacyNote: string;
}

const PERMISSION_CACHE_KEY = 'context_permissions_cache';
const PERMISSION_CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

export class ContextPermissionManager {
  private static instance: ContextPermissionManager | null = null;
  private permissionCache: { data: ContextPermissions; timestamp: number } | null = null;

  private constructor() {}

  public static getInstance(): ContextPermissionManager {
    if (!ContextPermissionManager.instance) {
      ContextPermissionManager.instance = new ContextPermissionManager();
    }
    return ContextPermissionManager.instance;
  }

  /**
   * Get all available context features
   */
  public getAvailableFeatures(): PermissionFeature[] {
    return [
      {
        id: 'location',
        name: 'Location Reminders',
        description: 'Get reminders when you arrive at specific places',
        icon: '📍',
        isEnabled: false,
        isRequired: false,
        permissions: Platform.select({
          ios: ['Location When in Use', 'Location Always'],
          android: ['Fine Location', 'Background Location'],
          default: [],
        }),
      },
      {
        id: 'voice',
        name: 'Voice Input',
        description: 'Create reminders by speaking instead of typing',
        icon: '🎤',
        isEnabled: false,
        isRequired: false,
        permissions: Platform.select({
          ios: ['Microphone', 'Speech Recognition'],
          android: ['Record Audio'],
          default: [],
        }),
      },
      {
        id: 'calendar',
        name: 'Calendar Integration',
        description: 'Avoid conflicts with your existing calendar events',
        icon: '📅',
        isEnabled: false,
        isRequired: false,
        permissions: ['Calendar Read Access'],
      },
    ];
  }

  /**
   * Get permission onboarding steps
   */
  public getOnboardingSteps(): PermissionOnboardingStep[] {
    const features = this.getAvailableFeatures();
    
    return features.map(feature => {
      switch (feature.id) {
        case 'location':
          return {
            feature,
            title: 'Location-Based Reminders',
            description: 'Never forget tasks when you arrive at the right place',
            benefitPoints: [
              'Get reminded to buy groceries when you reach the store',
              'Remember to call someone when you get home',
              'Set work reminders for when you arrive at the office',
              'Your location data stays on your device',
            ],
            privacyNote: 'Don\'t Forget only uses your location to trigger reminders. Location data is processed locally and never shared.',
          };
        
        case 'voice':
          return {
            feature,
            title: 'Voice Input',
            description: 'Create reminders hands-free with your voice',
            benefitPoints: [
              'Quickly add reminders while driving (hands-free)',
              'Add tasks while cooking or busy with other activities',
              'Natural language processing understands your intent',
              'Voice data is processed locally for privacy',
            ],
            privacyNote: 'Voice recognition happens on your device. Audio is not stored or transmitted to external servers.',
          };
        
        case 'calendar':
          return {
            feature,
            title: 'Calendar Integration',
            description: 'Smart scheduling that avoids your busy times',
            benefitPoints: [
              'Automatically avoid scheduling reminders during meetings',
              'Get suggestions for the best time to complete tasks',
              'Read-only access means your calendar is never modified',
              'Works with Google Calendar and Microsoft Outlook',
            ],
            privacyNote: 'Don\'t Forget only reads your calendar to check for conflicts. We never modify or share your calendar data.',
          };
        
        default:
          return {
            feature,
            title: feature.name,
            description: feature.description,
            benefitPoints: [],
            privacyNote: 'Your data is processed securely and never shared without your consent.',
          };
      }
    });
  }

  /**
   * Check all permission statuses
   */
  public async checkAllPermissions(useCache: boolean = true): Promise<Result<ContextPermissions>> {
    try {
      // Return cached data if available and fresh
      if (useCache && this.permissionCache) {
        const age = Date.now() - this.permissionCache.timestamp;
        if (age < PERMISSION_CACHE_DURATION) {
          return success(this.permissionCache.data);
        }
      }

      console.log('🔐 Checking all context permissions...');

      // Check location permissions
      const locationPermissions = await locationService.checkPermissions();
      
      // Check voice permissions
      const voicePermissions = await voiceService.checkPermissions();
      
      // Check calendar connections
      const calendarProviders = await calendarService.getProviders();
      const calendarPermissions = {
        google: calendarProviders.find(p => p.id === 'google')?.isConnected || false,
        microsoft: calendarProviders.find(p => p.id === 'microsoft')?.isConnected || false,
      };

      const permissions: ContextPermissions = {
        location: locationPermissions,
        voice: voicePermissions,
        calendar: calendarPermissions,
      };

      // Cache the results
      this.permissionCache = {
        data: permissions,
        timestamp: Date.now(),
      };

      // Also store in AsyncStorage for persistence
      await AsyncStorage.setItem(PERMISSION_CACHE_KEY, JSON.stringify(this.permissionCache));

      return success(permissions);
    } catch (err) {
      console.error('Failed to check permissions:', err);
      return error(new DatabaseError('Failed to check permissions', err as Error));
    }
  }

  /**
   * Request permissions for a specific feature
   */
  public async requestFeaturePermissions(featureId: 'location' | 'voice' | 'calendar'): Promise<Result<boolean>> {
    try {
      console.log(`🔐 Requesting permissions for ${featureId}...`);

      switch (featureId) {
        case 'location': {
          const locationResult = await locationService.requestPermissions();
          if (locationResult.success) {
            const granted = locationResult.data.canUseGeofencing;
            this.clearPermissionCache();
            return success(granted);
          }
          return error(locationResult.error);
        }

        case 'voice': {
          const voiceResult = await voiceService.requestPermissions();
          if (voiceResult.success) {
            const granted = voiceResult.data.canUseVoice;
            this.clearPermissionCache();
            return success(granted);
          }
          return error(voiceResult.error);
        }

        case 'calendar':
          // Calendar permissions are handled through OAuth flow
          // This would show a picker for Google vs Microsoft
          return this.showCalendarProviderPicker();

        default:
          return error(new DatabaseError(`Unknown feature: ${featureId}`));
      }
    } catch (err) {
      console.error(`Failed to request ${featureId} permissions:`, err);
      return error(new DatabaseError(`Failed to request ${featureId} permissions`, err as Error));
    }
  }

  /**
   * Show explanation for why a permission is needed
   */
  public showPermissionRationale(featureId: 'location' | 'voice' | 'calendar'): void {
    const steps = this.getOnboardingSteps();
    const step = steps.find(s => s.feature.id === featureId);
    
    if (!step) {return;}

    Alert.alert(
      step.title,
      `${step.description}\n\n${step.benefitPoints.map(point => `• ${point}`).join('\n')}\n\n${step.privacyNote}`,
      [
        { text: 'Not Now', style: 'cancel' },
        {
          text: 'Enable',
          onPress: () => { void this.requestFeaturePermissions(featureId); },
        },
      ]
    );
  }

  /**
   * Handle blocked permissions by opening settings
   */
  public handleBlockedPermissions(featureId: 'location' | 'voice' | 'calendar'): void {
    const featureNames = {
      location: 'location',
      voice: 'microphone',
      calendar: 'calendar',
    };

    Alert.alert(
      'Permission Required',
      `${featureNames[featureId]} permission is required for this feature. You can enable it in your device settings.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Open Settings',
          onPress: () => { void Linking.openSettings(); },
        },
      ]
    );
  }

  /**
   * Get features that can be used with current permissions
   */
  public async getEnabledFeatures(): Promise<Result<PermissionFeature[]>> {
    const permissionsResult = await this.checkAllPermissions();
    if (!permissionsResult.success) {
      return permissionsResult as Result<PermissionFeature[]>;
    }

    const permissions = permissionsResult.data;
    const features = this.getAvailableFeatures();

    const enabledFeatures = features.map(feature => ({
      ...feature,
      isEnabled: this.isFeatureEnabled(feature.id, permissions),
    }));

    return success(enabledFeatures);
  }

  /**
   * Clear permission cache
   */
  public clearPermissionCache(): void {
    this.permissionCache = null;
    void AsyncStorage.removeItem(PERMISSION_CACHE_KEY);
  }

  /**
   * Get degraded functionality message for disabled features
   */
  public getDegradedFunctionalityMessage(featureId: 'location' | 'voice' | 'calendar'): string {
    switch (featureId) {
      case 'location':
        return 'Location reminders are disabled. You can still create time-based reminders.';
      case 'voice':
        return 'Voice input is disabled. You can still create reminders by typing.';
      case 'calendar':
        return 'Calendar integration is disabled. Reminders may conflict with your existing events.';
      default:
        return 'This feature is currently disabled.';
    }
  }

  // Private methods

  private isFeatureEnabled(featureId: string, permissions: ContextPermissions): boolean {
    switch (featureId) {
      case 'location':
        return permissions.location.canUseGeofencing;
      case 'voice':
        return permissions.voice.canUseVoice;
      case 'calendar':
        return permissions.calendar.google || permissions.calendar.microsoft;
      default:
        return false;
    }
  }

  private async showCalendarProviderPicker(): Promise<Result<boolean>> {
    return new Promise((resolve) => {
      Alert.alert(
        'Calendar Integration',
        'Choose your calendar provider to enable conflict detection:',
        [
          { text: 'Cancel', style: 'cancel', onPress: () => resolve(success(false)) },
          {
            text: 'Google Calendar',
            onPress: () => {
              void (async () => {
                const result = await calendarService.connectProvider('google');
                this.clearPermissionCache();
                resolve(success(result.success));
              })();
            },
          },
          {
            text: 'Microsoft Calendar',
            onPress: () => {
              void (async () => {
                const result = await calendarService.connectProvider('microsoft');
                this.clearPermissionCache();
                resolve(success(result.success));
              })();
            },
          },
        ]
      );
    });
  }
}

// Export singleton instance
export const contextPermissionManager = ContextPermissionManager.getInstance();