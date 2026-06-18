import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { toISODateTime } from '@dontforget/shared';
import type { ISODateTime } from '@dontforget/shared';

// Initialize dayjs plugins
dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * Snooze options for reminder postponement
 */
export interface SnoozeOption {
  label: string;
  description: string;
  value: string; // Unique identifier
  icon?: string; // Optional icon name for UI
}

/**
 * Pure utility functions for common snooze operations
 * These functions calculate new reminder times based on current time and timezone
 */
export class SnoozeUtilities {
  /**
   * Get all available snooze preset options
   */
  static getSnoozePresets(timezone: string = 'UTC'): SnoozeOption[] {
    const now = dayjs().tz(timezone);
    const isEvening = now.hour() >= 17; // After 5 PM
    const isMorning = now.hour() < 12; // Before noon

    const presets: SnoozeOption[] = [
      {
        label: '15 minutes',
        description: 'Remind me in 15 minutes',
        value: '15m',
        icon: 'clock',
      },
      {
        label: '1 hour',
        description: 'Remind me in 1 hour',
        value: '1h',
        icon: 'clock',
      },
      {
        label: '2 hours',
        description: 'Remind me in 2 hours',
        value: '2h',
        icon: 'clock',
      },
    ];

    // Context-aware presets based on time of day
    if (isEvening) {
      presets.push({
        label: 'Tomorrow morning',
        description: 'Remind me tomorrow at 9:00 AM',
        value: 'tomorrow_morning',
        icon: 'sunrise',
      });
    }

    if (isMorning) {
      presets.push({
        label: 'Tonight',
        description: 'Remind me tonight at 7:00 PM',
        value: 'tonight',
        icon: 'moon',
      });
    }

    // Weekend/weekday aware presets
    const dayOfWeek = now.day(); // 0 = Sunday, 6 = Saturday
    if (dayOfWeek >= 1 && dayOfWeek <= 5) { // Monday to Friday
      presets.push({
        label: 'This weekend',
        description: 'Remind me this Saturday at 10:00 AM',
        value: 'this_weekend',
        icon: 'calendar',
      });
    }

    presets.push(
      {
        label: 'Next week',
        description: 'Remind me next Monday at 9:00 AM',
        value: 'next_week',
        icon: 'calendar',
      },
      {
        label: 'Custom time',
        description: 'Choose a specific date and time',
        value: 'custom',
        icon: 'edit',
      }
    );

    return presets;
  }

  /**
   * Calculate snooze time based on preset option
   */
  static calculateSnoozeTime(
    option: string,
    currentTime: ISODateTime,
    timezone: string = 'UTC'
  ): ISODateTime {
    const now = dayjs(currentTime).tz(timezone);

    switch (option) {
      case '15m':
        return toISODateTime(now.add(15, 'minutes'));

      case '30m':
        return toISODateTime(now.add(30, 'minutes'));

      case '1h':
        return toISODateTime(now.add(1, 'hour'));

      case '2h':
        return toISODateTime(now.add(2, 'hours'));

      case '4h':
        return toISODateTime(now.add(4, 'hours'));

      case 'tonight':
        return toISODateTime(
          now
            .hour(19) // 7 PM
            .minute(0)
            .second(0)
            .millisecond(0)
        );

      case 'tomorrow_morning':
        return toISODateTime(
          now
            .add(1, 'day')
            .hour(9) // 9 AM
            .minute(0)
            .second(0)
            .millisecond(0)
        );

      case 'tomorrow_evening':
        return toISODateTime(
          now
            .add(1, 'day')
            .hour(19) // 7 PM
            .minute(0)
            .second(0)
            .millisecond(0)
        );

      case 'this_weekend':
        // Saturday at 10 AM
        return toISODateTime(
          now
            .day(6) // Saturday
            .hour(10)
            .minute(0)
            .second(0)
            .millisecond(0)
        );

      case 'next_week':
        // Next Monday at 9 AM
        return toISODateTime(
          now
            .add(1, 'week')
            .day(1) // Monday
            .hour(9)
            .minute(0)
            .second(0)
            .millisecond(0)
        );

      case 'next_month':
        // First day of next month at 9 AM
        return toISODateTime(
          now
            .add(1, 'month')
            .date(1)
            .hour(9)
            .minute(0)
            .second(0)
            .millisecond(0)
        );

      default:
        // Default to 15 minutes if unknown option
        return toISODateTime(now.add(15, 'minutes'));
    }
  }

  /**
   * Get snooze option by value
   */
  static getSnoozeOption(value: string, timezone: string = 'UTC'): SnoozeOption | undefined {
    const presets = this.getSnoozePresets(timezone);
    return presets.find(preset => preset.value === value);
  }

  /**
   * Smart snooze calculation based on context
   * Automatically chooses appropriate snooze time based on current time and original reminder time
   */
  static smartSnooze(
    currentTime: ISODateTime,
    originalReminderTime: ISODateTime,
    timezone: string = 'UTC'
  ): {
    snoozeTime: ISODateTime;
    reason: string;
    option: SnoozeOption;
  } {
    const now = dayjs(currentTime).tz(timezone);
    const original = dayjs(originalReminderTime).tz(timezone);
    const hour = now.hour();

    // If it's late at night (after 10 PM), snooze to tomorrow morning
    if (hour >= 22) {
      const snoozeTime = this.calculateSnoozeTime('tomorrow_morning', currentTime, timezone);
      return {
        snoozeTime,
        reason: 'Late night - moved to tomorrow morning',
        option: {
          label: 'Tomorrow morning',
          description: 'Remind me tomorrow at 9:00 AM',
          value: 'tomorrow_morning',
          icon: 'sunrise',
        },
      };
    }

    // If it's very early morning (before 7 AM), snooze to normal morning time
    if (hour < 7) {
      const snoozeTime = toISODateTime(now.hour(9).minute(0).second(0).millisecond(0));
      return {
        snoozeTime,
        reason: 'Too early - moved to 9:00 AM',
        option: {
          label: 'This morning',
          description: 'Remind me at 9:00 AM',
          value: 'this_morning',
          icon: 'sunrise',
        },
      };
    }

    // If during work hours (9 AM - 5 PM), use short snooze
    if (hour >= 9 && hour < 17) {
      const snoozeTime = this.calculateSnoozeTime('1h', currentTime, timezone);
      return {
        snoozeTime,
        reason: 'Work hours - short snooze',
        option: {
          label: '1 hour',
          description: 'Remind me in 1 hour',
          value: '1h',
          icon: 'clock',
        },
      };
    }

    // Evening hours - snooze to tonight or tomorrow
    if (hour >= 17 && hour < 22) {
      // If the original reminder was for today, keep it tonight
      if (original.isSame(now, 'day')) {
        const snoozeTime = this.calculateSnoozeTime('2h', currentTime, timezone);
        return {
          snoozeTime,
          reason: 'Evening - short delay',
          option: {
            label: '2 hours',
            description: 'Remind me in 2 hours',
            value: '2h',
            icon: 'clock',
          },
        };
      } else {
        const snoozeTime = this.calculateSnoozeTime('tomorrow_morning', currentTime, timezone);
        return {
          snoozeTime,
          reason: 'Evening - moved to tomorrow',
          option: {
            label: 'Tomorrow morning',
            description: 'Remind me tomorrow at 9:00 AM',
            value: 'tomorrow_morning',
            icon: 'sunrise',
          },
        };
      }
    }

    // Default fallback
    const snoozeTime = this.calculateSnoozeTime('1h', currentTime, timezone);
    return {
      snoozeTime,
      reason: 'Default snooze',
      option: {
        label: '1 hour',
        description: 'Remind me in 1 hour',
        value: '1h',
        icon: 'clock',
      },
    };
  }

  /**
   * Calculate multiple snooze suggestions
   */
  static getSnoozesuggestions(
    currentTime: ISODateTime,
    timezone: string = 'UTC',
    count: number = 4
  ): Array<{
    snoozeTime: ISODateTime;
    option: SnoozeOption;
    isSmartChoice?: boolean;
  }> {
    const suggestions = [];
    const presets = this.getSnoozePresets(timezone);
    const smartChoice = this.smartSnooze(currentTime, currentTime, timezone);

    // Add smart choice first
    suggestions.push({
      snoozeTime: smartChoice.snoozeTime,
      option: smartChoice.option,
      isSmartChoice: true,
    });

    // Add other common presets
    const commonPresets = ['15m', '1h', 'tonight', 'tomorrow_morning'];
    for (const presetValue of commonPresets) {
      if (suggestions.length >= count) {break;}
      
      // Skip if it's the same as smart choice
      if (presetValue === smartChoice.option.value) {continue;}

      const preset = presets.find(p => p.value === presetValue);
      if (preset) {
        suggestions.push({
          snoozeTime: this.calculateSnoozeTime(presetValue, currentTime, timezone),
          option: preset,
        });
      }
    }

    return suggestions.slice(0, count);
  }

  /**
   * Validate snooze time to ensure it's in the future
   */
  static validateSnoozeTime(
    snoozeTime: ISODateTime,
    currentTime: ISODateTime,
    timezone: string = 'UTC'
  ): {
    isValid: boolean;
    error?: string;
    adjustedTime?: ISODateTime;
  } {
    const now = dayjs(currentTime).tz(timezone);
    const snooze = dayjs(snoozeTime).tz(timezone);

    if (snooze.isBefore(now)) {
      // If snooze time is in the past, adjust to next valid time
      const adjustedTime = this.calculateSnoozeTime('15m', currentTime, timezone);
      return {
        isValid: false,
        error: 'Snooze time cannot be in the past',
        adjustedTime,
      };
    }

    // Check if it's too far in the future (more than 1 year)
    if (snooze.isAfter(now.add(1, 'year'))) {
      return {
        isValid: false,
        error: 'Snooze time cannot be more than 1 year in the future',
      };
    }

    return {
      isValid: true,
    };
  }

  /**
   * Format snooze time for display
   */
  static formatSnoozeTime(
    snoozeTime: ISODateTime,
    currentTime: ISODateTime,
    timezone: string = 'UTC'
  ): string {
    const now = dayjs(currentTime).tz(timezone);
    const snooze = dayjs(snoozeTime).tz(timezone);

    // If it's today, show time only
    if (snooze.isSame(now, 'day')) {
      return snooze.format('h:mm A');
    }

    // If it's tomorrow, show "Tomorrow at time"
    if (snooze.isSame(now.add(1, 'day'), 'day')) {
      return `Tomorrow at ${snooze.format('h:mm A')}`;
    }

    // If it's this week, show day and time
    if (snooze.isSame(now, 'week')) {
      return snooze.format('dddd [at] h:mm A');
    }

    // Otherwise show full date and time
    return snooze.format('MMM D [at] h:mm A');
  }

  /**
   * Calculate relative time until snooze
   */
  static getTimeUntilSnooze(
    snoozeTime: ISODateTime,
    currentTime: ISODateTime,
    timezone: string = 'UTC'
  ): string {
    const now = dayjs(currentTime).tz(timezone);
    const snooze = dayjs(snoozeTime).tz(timezone);
    const diffMinutes = snooze.diff(now, 'minutes');

    if (diffMinutes < 1) {
      return 'now';
    } else if (diffMinutes < 60) {
      return `${diffMinutes} minute${diffMinutes === 1 ? '' : 's'}`;
    } else if (diffMinutes < 1440) { // Less than 24 hours
      const hours = Math.floor(diffMinutes / 60);
      const remainingMinutes = diffMinutes % 60;
      if (remainingMinutes === 0) {
        return `${hours} hour${hours === 1 ? '' : 's'}`;
      } else {
        return `${hours}h ${remainingMinutes}m`;
      }
    } else {
      const days = Math.floor(diffMinutes / 1440);
      return `${days} day${days === 1 ? '' : 's'}`;
    }
  }
}