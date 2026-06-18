/**
 * Notification permissions manager (non-UI logic only)
 * 
 * Handles:
 * - Basic notification permission request
 * - Android exact alarms permission (API 31+)
 * - Permission status checking
 * - Settings navigation for manual permission changes
 */

import { Alert, Linking, Platform } from 'react-native';
import { PERMISSIONS, RESULTS, request, check, openSettings } from 'react-native-permissions';
import { notificationService } from '../services/NotificationService';
import type { Result } from '@dontforget/shared';
import { success, error } from '@dontforget/shared';

/**
 * Permission status enum
 */
export type PermissionStatus = 'not-requested' | 'granted' | 'denied' | 'blocked';

/**
 * Permission state interface
 */
export interface PermissionState {
  notifications: PermissionStatus;
  exactAlarms: PermissionStatus;
  canScheduleReliable: boolean;
}

/**
 * Notification permissions manager
 */
export class NotificationPermissions {
  private static instance: NotificationPermissions | null = null;
  
  static getInstance(): NotificationPermissions {
    if (!NotificationPermissions.instance) {
      NotificationPermissions.instance = new NotificationPermissions();
    }
    return NotificationPermissions.instance;
  }

  /**
   * Check current permission status
   */
  async checkPermissions(): Promise<PermissionState> {
    try {
      // Check basic notification permission
      let notificationStatus: PermissionStatus = 'not-requested';
      
      if (Platform.OS === 'ios') {
        // iOS doesn't need explicit permission check since notifee handles it
        notificationStatus = 'not-requested';
      } else {
        try {
          const result = await check(PERMISSIONS.ANDROID.POST_NOTIFICATIONS);
          notificationStatus = this.mapPermissionResult(result);
        } catch (err) {
          console.warn('Failed to check Android notification permission:', err);
          notificationStatus = 'not-requested';
        }
      }

      // Check exact alarms permission (Android only)
      let exactAlarmsStatus: PermissionStatus = 'granted'; // Default granted for non-Android
      
      if (Platform.OS === 'android' && Platform.Version >= 31) {
        const permissionResult = await notificationService.getPermissionStatus();
        if (permissionResult.success) {
          exactAlarmsStatus = permissionResult.data.exactAlarms ? 'granted' : 'denied';
        }
      }

      const canScheduleReliable = notificationStatus === 'granted' && 
                                 exactAlarmsStatus === 'granted';

      return {
        notifications: notificationStatus,
        exactAlarms: exactAlarmsStatus,
        canScheduleReliable,
      };
    } catch (err) {
      console.error('Error checking permissions:', err);
      return {
        notifications: 'denied',
        exactAlarms: 'denied',
        canScheduleReliable: false,
      };
    }
  }

  /**
   * Request all necessary permissions
   */
  async requestPermissions(): Promise<Result<PermissionState>> {
    try {
      // Step 1: Request basic notification permission
      const notificationResult = await this.requestNotificationPermission();
      if (!notificationResult.success) {
        return notificationResult;
      }

      // Step 2: Request exact alarms permission (Android API 31+)
      const exactAlarmResult = await this.requestExactAlarmPermission();
      if (!exactAlarmResult.success) {
        return exactAlarmResult;
      }

      // Step 3: Initialize notification service
      const initResult = await notificationService.initialize();
      if (!initResult.success) {
        return initResult as Result<PermissionState>;
      }

      // Return final permission state
      const finalState = await this.checkPermissions();
      return success(finalState);
    } catch (err) {
      return error(new Error(`Permission request failed: ${err}`));
    }
  }

  /**
   * Request basic notification permission
   */
  private async requestNotificationPermission(): Promise<Result<PermissionStatus>> {
    try {
      let result;
      
      if (Platform.OS === 'ios') {
        // iOS notifications are handled by notifee directly
        const permissionResult = await notificationService.requestPermissions();
        const status = permissionResult.success && permissionResult.data ? 'granted' : 'denied';
        return success(status);
      } else {
        try {
          result = await request(PERMISSIONS.ANDROID.POST_NOTIFICATIONS);
        } catch (err) {
          console.warn('Failed to request Android notification permission:', err);
          return success('denied');
        }
      }

      const status = this.mapPermissionResult(result);
      
      if (status === 'blocked') {
        this.showPermissionBlockedAlert('notifications');
      }

      return success(status);
    } catch (err) {
      return error(new Error(`Notification permission request failed: ${err}`));
    }
  }

  /**
   * Request exact alarm permission (Android API 31+)
   */
  private async requestExactAlarmPermission(): Promise<Result<PermissionStatus>> {
    try {
      if (Platform.OS !== 'android' || Platform.Version < 31) {
        return success('granted');
      }

      const permissionResult = await notificationService.requestPermissions();
      if (!permissionResult.success) {
        return error(new Error('Exact alarm permission request failed'));
      }

      const status = permissionResult.data ? 'granted' : 'denied';
      return success(status);
    } catch (err) {
      return error(new Error(`Exact alarm permission request failed: ${err}`));
    }
  }

  /**
   * Map react-native-permissions result to our status
   */
  private mapPermissionResult(result: string): PermissionStatus {
    switch (result) {
      case RESULTS.GRANTED:
        return 'granted';
      case RESULTS.DENIED:
        return 'denied';
      case RESULTS.BLOCKED:
        return 'blocked';
      case RESULTS.UNAVAILABLE:
        return 'denied';
      default:
        return 'not-requested';
    }
  }

  /**
   * Show alert when permission is permanently blocked
   */
  private showPermissionBlockedAlert(type: 'notifications' | 'exact-alarms'): void {
    const content = {
      notifications: {
        title: 'Notifications Blocked',
        message: 'Notification permissions are blocked. To enable reminders, please go to Settings and allow notifications for Don\'t Forget.',
      },
      'exact-alarms': {
        title: 'Exact Alarms Blocked',
        message: 'Exact alarm permissions are blocked. For reliable reminders, please go to Settings and allow exact alarms for Don\'t Forget.',
      },
    };

    const { title, message } = content[type];

    Alert.alert(
      title,
      message,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Settings',
          onPress: () => {
            if (Platform.OS === 'ios') {
              void Linking.openURL('app-settings:');
            } else {
              void openSettings();
            }
          },
        },
      ]
    );
  }
}

/**
 * Utility functions for permission rationale
 */
export const getPermissionRationale = (permission: 'notifications' | 'exact-alarms') => {
  const rationales = {
    notifications: {
      title: 'Allow Notifications',
      description: 'Get reminded at exactly the right time for your tasks and events.',
      benefits: [
        'Never miss important deadlines',
        'Get notified even when the app is closed',
        'Instant action buttons (Done, Snooze, etc.)',
        'Works offline without internet',
      ],
    },
    'exact-alarms': {
      title: 'Precise Timing',
      description: 'Enable exact alarms for reliable, on-time reminders.',
      benefits: [
        'Reminders fire exactly on time (not delayed)',
        'Works in battery optimization mode',
        'System-level reliability guarantee',
        'Consistent across all Android versions',
      ],
    },
  };

  return rationales[permission];
};

/**
 * Export singleton instance
 */
export const notificationPermissions = NotificationPermissions.getInstance();