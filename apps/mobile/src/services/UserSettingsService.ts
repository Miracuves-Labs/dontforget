import { MMKV } from 'react-native-mmkv';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

dayjs.extend(utc);
dayjs.extend(timezone);

export interface QuietHours {
  startHour: number;
  endHour: number;
}

export interface UserSettings {
  timezone: string;
  hasManualTimezoneOverride: boolean;
  quietHours: QuietHours;
}

const STORAGE_ID = 'dontforget-settings';
const KEY_TIMEZONE = 'timezone';
const KEY_TIMEZONE_OVERRIDE = 'timezoneOverrideEnabled';
const KEY_QUIET_HOURS_START = 'quietHoursStart';
const KEY_QUIET_HOURS_END = 'quietHoursEnd';

const DEFAULT_QUIET_HOURS: QuietHours = {
  startHour: 22,
  endHour: 7,
};

export class UserSettingsService {
  private static instance: UserSettingsService | null = null;

  private readonly mmkv: InstanceType<typeof MMKV>;

  private constructor() {
    this.mmkv = new MMKV({ id: STORAGE_ID });
  }

  public static getInstance(): UserSettingsService {
    if (!UserSettingsService.instance) {
      UserSettingsService.instance = new UserSettingsService();
    }
    return UserSettingsService.instance;
  }

  public getSettings(): UserSettings {
    return {
      timezone: this.getTimezone(),
      hasManualTimezoneOverride: this.hasManualTimezoneOverride(),
      quietHours: this.getQuietHours(),
    };
  }

  public getTimezone(): string {
    const storedTimezone = this.mmkv.getString(KEY_TIMEZONE);
    if (storedTimezone && this.isValidTimezone(storedTimezone)) {
      return storedTimezone;
    }

    return this.getDeviceTimezone();
  }

  public setUserTimezone(timezoneValue: string): void {
    const normalizedTimezone = this.normalizeTimezone(timezoneValue);
    this.mmkv.set(KEY_TIMEZONE, normalizedTimezone);
    this.mmkv.set(KEY_TIMEZONE_OVERRIDE, true);
  }

  public clearUserTimezoneOverride(): void {
    this.mmkv.delete(KEY_TIMEZONE);
    this.mmkv.set(KEY_TIMEZONE_OVERRIDE, false);
  }

  public hasManualTimezoneOverride(): boolean {
    return this.mmkv.getBoolean(KEY_TIMEZONE_OVERRIDE) ?? false;
  }

  public getQuietHours(): QuietHours {
    return {
      startHour: this.clampHour(
        this.mmkv.getNumber(KEY_QUIET_HOURS_START) ??
          DEFAULT_QUIET_HOURS.startHour,
      ),
      endHour: this.clampHour(
        this.mmkv.getNumber(KEY_QUIET_HOURS_END) ?? DEFAULT_QUIET_HOURS.endHour,
      ),
    };
  }

  public setQuietHours(quietHours: QuietHours): void {
    this.mmkv.set(KEY_QUIET_HOURS_START, this.clampHour(quietHours.startHour));
    this.mmkv.set(KEY_QUIET_HOURS_END, this.clampHour(quietHours.endHour));
  }

  public updateSettings(updates: Partial<UserSettings>): void {
    if (updates.timezone !== undefined) {
      this.setUserTimezone(updates.timezone);
    }

    if (updates.quietHours !== undefined) {
      this.setQuietHours(updates.quietHours);
    }
  }

  private getDeviceTimezone(): string {
    const fallbackTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    if (fallbackTimezone && this.isValidTimezone(fallbackTimezone)) {
      return fallbackTimezone;
    }

    return 'UTC';
  }

  private normalizeTimezone(timezoneValue: string): string {
    if (this.isValidTimezone(timezoneValue)) {
      return timezoneValue;
    }

    return this.getDeviceTimezone();
  }

  private isValidTimezone(timezoneValue: string): boolean {
    if (!timezoneValue) {
      return false;
    }

    try {
      return dayjs().tz(timezoneValue).format().length > 0;
    } catch {
      return false;
    }
  }

  private clampHour(hour: number): number {
    return Math.max(0, Math.min(23, Math.round(hour)));
  }
}

export const userSettingsService = UserSettingsService.getInstance();
