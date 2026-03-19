import { MMKV } from 'react-native-mmkv';
import type { Timezone, ULID } from '@dontforget/shared';

/**
 * App settings interface
 */
export interface AppSettings {
  userId?: ULID;
  timezone: Timezone;
  defaultSnoozeMinutes: number;
  quietHoursStart: number; // 0-23 hour
  quietHoursEnd: number;   // 0-23 hour
  isFirstRun: boolean;
  enabledNotifications: boolean;
  enabledLocationReminders: boolean;
  theme: 'light' | 'dark' | 'system';
  lastSyncAt?: string;
}

/**
 * Default settings
 */
const DEFAULT_SETTINGS: AppSettings = {
  timezone: 'UTC',
  defaultSnoozeMinutes: 15,
  quietHoursStart: 22, // 10 PM
  quietHoursEnd: 7,    // 7 AM
  isFirstRun: true,
  enabledNotifications: true,
  enabledLocationReminders: true,
  theme: 'system',
};

/**
 * Settings store using MMKV for fast, synchronous storage
 */
export class SettingsStore {
  private mmkv: MMKV;

  constructor() {
    this.mmkv = new MMKV({ id: 'dontforget-settings' });
  }

  /**
   * Get all settings
   */
  getSettings(): AppSettings {
    const userId = this.mmkv.getString('userId') as ULID | undefined;
    const settings: AppSettings = {
      timezone: (this.mmkv.getString('timezone') as Timezone) ?? DEFAULT_SETTINGS.timezone,
      defaultSnoozeMinutes: this.mmkv.getNumber('defaultSnoozeMinutes') ?? DEFAULT_SETTINGS.defaultSnoozeMinutes,
      quietHoursStart: this.mmkv.getNumber('quietHoursStart') ?? DEFAULT_SETTINGS.quietHoursStart,
      quietHoursEnd: this.mmkv.getNumber('quietHoursEnd') ?? DEFAULT_SETTINGS.quietHoursEnd,
      isFirstRun: this.mmkv.getBoolean('isFirstRun') ?? DEFAULT_SETTINGS.isFirstRun,
      enabledNotifications: this.mmkv.getBoolean('enabledNotifications') ?? DEFAULT_SETTINGS.enabledNotifications,
      enabledLocationReminders: this.mmkv.getBoolean('enabledLocationReminders') ?? DEFAULT_SETTINGS.enabledLocationReminders,
      theme: (this.mmkv.getString('theme') as 'light' | 'dark' | 'system') ?? DEFAULT_SETTINGS.theme,
    };
    
    if (userId) {
      settings.userId = userId;
    }
    
    const lastSyncAt = this.mmkv.getString('lastSyncAt');
    if (lastSyncAt) {
      settings.lastSyncAt = lastSyncAt;
    }
    
    return settings;
  }

  /**
   * Update settings partially
   */
  updateSettings(updates: Partial<AppSettings>): void {
    Object.entries(updates).forEach(([key, value]) => {
      if (value !== undefined) {
        if (typeof value === 'string') {
          this.mmkv.set(key, value);
        } else if (typeof value === 'number') {
          this.mmkv.set(key, value);
        } else if (typeof value === 'boolean') {
          this.mmkv.set(key, value);
        }
      }
    });
  }

  /**
   * Get user ID
   */
  getUserId(): ULID | undefined {
    return this.mmkv.getString('userId') as ULID | undefined;
  }

  /**
   * Set user ID
   */
  setUserId(userId: ULID): void {
    this.mmkv.set('userId', userId);
  }

  /**
   * Get timezone
   */
  getTimezone(): Timezone {
    return (this.mmkv.getString('timezone') as Timezone) ?? DEFAULT_SETTINGS.timezone;
  }

  /**
   * Set timezone
   */
  setTimezone(timezone: Timezone): void {
    this.mmkv.set('timezone', timezone);
  }

  /**
   * Get default snooze minutes
   */
  getDefaultSnoozeMinutes(): number {
    return this.mmkv.getNumber('defaultSnoozeMinutes') ?? DEFAULT_SETTINGS.defaultSnoozeMinutes;
  }

  /**
   * Set default snooze minutes
   */
  setDefaultSnoozeMinutes(minutes: number): void {
    this.mmkv.set('defaultSnoozeMinutes', minutes);
  }

  /**
   * Get quiet hours start (0-23)
   */
  getQuietHoursStart(): number {
    return this.mmkv.getNumber('quietHoursStart') ?? DEFAULT_SETTINGS.quietHoursStart;
  }

  /**
   * Set quiet hours start (0-23) 
   */
  setQuietHoursStart(hour: number): void {
    this.mmkv.set('quietHoursStart', Math.max(0, Math.min(23, hour)));
  }

  /**
   * Get quiet hours end (0-23)
   */
  getQuietHoursEnd(): number {
    return this.mmkv.getNumber('quietHoursEnd') ?? DEFAULT_SETTINGS.quietHoursEnd;
  }

  /**
   * Set quiet hours end (0-23)
   */
  setQuietHoursEnd(hour: number): void {
    this.mmkv.set('quietHoursEnd', Math.max(0, Math.min(23, hour)));
  }

  /**
   * Check if this is first run
   */
  isFirstRun(): boolean {
    return this.mmkv.getBoolean('isFirstRun') ?? DEFAULT_SETTINGS.isFirstRun;
  }

  /**
   * Mark first run as complete
   */
  completeFirstRun(): void {
    this.mmkv.set('isFirstRun', false);
  }

  /**
   * Get notifications enabled status
   */
  isNotificationsEnabled(): boolean {
    return this.mmkv.getBoolean('enabledNotifications') ?? DEFAULT_SETTINGS.enabledNotifications;
  }

  /**
   * Set notifications enabled status
   */
  setNotificationsEnabled(enabled: boolean): void {
    this.mmkv.set('enabledNotifications', enabled);
  }

  /**
   * Get location reminders enabled status
   */
  isLocationRemindersEnabled(): boolean {
    return this.mmkv.getBoolean('enabledLocationReminders') ?? DEFAULT_SETTINGS.enabledLocationReminders;
  }

  /**
   * Set location reminders enabled status
   */
  setLocationRemindersEnabled(enabled: boolean): void {
    this.mmkv.set('enabledLocationReminders', enabled);
  }

  /**
   * Get theme preference
   */
  getTheme(): 'light' | 'dark' | 'system' {
    return (this.mmkv.getString('theme') as 'light' | 'dark' | 'system') ?? DEFAULT_SETTINGS.theme;
  }

  /**
   * Set theme preference
   */
  setTheme(theme: 'light' | 'dark' | 'system'): void {
    this.mmkv.set('theme', theme);
  }

  /**
   * Get last sync timestamp
   */
  getLastSyncAt(): string | undefined {
    return this.mmkv.getString('lastSyncAt');
  }

  /**
   * Update last sync timestamp
   */
  setLastSyncAt(timestamp: string): void {
    this.mmkv.set('lastSyncAt', timestamp);
  }

  /**
   * Clear all settings (dev only)
   */
  reset(): void {
    this.mmkv.clearAll();
  }

  /**
   * Check if a key exists
   */
  has(key: string): boolean {
    return this.mmkv.contains(key);
  }

  /**
   * Get all keys
   */
  getAllKeys(): string[] {
    return this.mmkv.getAllKeys();
  }
}

// Global settings store instance
export const settingsStore = new SettingsStore();