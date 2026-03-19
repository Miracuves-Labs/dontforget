/**
 * CalendarConflictService - Smart scheduling that avoids calendar conflicts
 * 
 * Features:
 * - Integration with existing SchedulingEngine and TaskCreationService
 * - Automatic conflict detection when creating reminders
 * - Smart time suggestions that avoid busy periods
 * - User preference for conflict avoidance (can be disabled)
 * - Fallback to original time if no alternatives found
 */

import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import type { ISODateTime, Result } from '@dontforget/shared';
import { success, error, DatabaseError } from '@dontforget/shared';
import { calendarService } from './CalendarService';
import { settingsStore } from '../data/SettingsStore';
import type { ConflictDetectionResult } from './CalendarService';

dayjs.extend(utc);
dayjs.extend(timezone);

export interface ConflictAvoidanceOptions {
  enabled: boolean;
  preferredTimeWindow: {
    startHour: number; // 9 AM default
    endHour: number;   // 18 PM default
  };
  bufferMinutes: number; // 15 minutes buffer before/after events
  maxShiftMinutes: number; // Maximum minutes to shift a reminder (120 default)
}

export interface ConflictAvoidanceResult {
  originalTime: ISODateTime;
  suggestedTime: ISODateTime;
  hasConflict: boolean;
  conflictReason?: string;
  alternativeTimes: ISODateTime[];
}

export interface SmartSchedulingOptions {
  avoidConflicts: boolean;
  respectQuietHours: boolean;
  timezone: string;
}

const DEFAULT_OPTIONS: ConflictAvoidanceOptions = {
  enabled: true,
  preferredTimeWindow: {
    startHour: 9,
    endHour: 18,
  },
  bufferMinutes: 15,
  maxShiftMinutes: 120,
};

export class CalendarConflictService {
  private static instance: CalendarConflictService | null = null;
  private options: ConflictAvoidanceOptions = DEFAULT_OPTIONS;

  private constructor() {}

  public static getInstance(): CalendarConflictService {
    if (!CalendarConflictService.instance) {
      CalendarConflictService.instance = new CalendarConflictService();
    }
    return CalendarConflictService.instance;
  }

  /**
   * Update conflict avoidance options
   */
  public setOptions(options: Partial<ConflictAvoidanceOptions>): void {
    this.options = { ...this.options, ...options };
  }

  /**
   * Get current options
   */
  public getOptions(): ConflictAvoidanceOptions {
    return { ...this.options };
  }

  /**
   * Check if a reminder time conflicts with calendar events and suggest alternatives
   */
  public async checkAndSuggestTime(
    originalTime: ISODateTime,
    durationMinutes: number = 15,
    options: SmartSchedulingOptions
  ): Promise<Result<ConflictAvoidanceResult>> {
    try {
      if (!options.avoidConflicts || !this.options.enabled) {
        // Conflict avoidance disabled, return original time
        return success({
          originalTime,
          suggestedTime: originalTime,
          hasConflict: false,
          alternativeTimes: [],
        });
      }

      console.log('🔍 Checking calendar conflicts for:', originalTime);

      // Check for conflicts
      const conflictResult = await calendarService.isTimeConflicting(originalTime, durationMinutes);
      if (!conflictResult.success) {
        console.warn('Failed to check calendar conflicts, using original time');
        return success({
          originalTime,
          suggestedTime: originalTime,
          hasConflict: false,
          alternativeTimes: [],
        });
      }

      const conflict = conflictResult.data;
      
      if (!conflict.hasConflict) {
        // No conflict, use original time
        return success({
          originalTime,
          suggestedTime: originalTime,
          hasConflict: false,
          alternativeTimes: conflict.suggestedTimes || [],
        });
      }

      // Conflict detected, find alternative time
      console.log('⚠️ Calendar conflict detected, finding alternative time...');
      
      const alternativeTime = await this.findBestAlternativeTime(
        originalTime,
        durationMinutes,
        options.timezone
      );

      const conflictReason = conflict.conflictingEvents.length > 0
        ? `Conflicts with: ${conflict.conflictingEvents[0]?.title || 'calendar event'}`
        : 'Conflicts with existing calendar event';

      return success({
        originalTime,
        suggestedTime: alternativeTime.success ? alternativeTime.data : originalTime,
        hasConflict: true,
        conflictReason,
        alternativeTimes: conflict.suggestedTimes || [],
      });
    } catch (err) {
      console.error('Failed to check calendar conflicts:', err);
      // Return original time on error
      return success({
        originalTime,
        suggestedTime: originalTime,
        hasConflict: false,
        alternativeTimes: [],
      });
    }
  }

  /**
   * Find the best alternative time that avoids conflicts
   */
  private async findBestAlternativeTime(
    originalTime: ISODateTime,
    durationMinutes: number,
    timezone: string
  ): Promise<Result<ISODateTime>> {
    try {
      const originalMoment = dayjs(originalTime).tz(timezone);
      const searchStartTime = originalMoment.startOf('day').hour(this.options.preferredTimeWindow.startHour);
      const searchEndTime = originalMoment.startOf('day').hour(this.options.preferredTimeWindow.endHour);

      // First, try times close to the original time
      const candidateTimes = this.generateCandidateTimes(
        originalTime,
        timezone,
        searchStartTime,
        searchEndTime
      );

      // Test each candidate time for conflicts
      for (const candidateTime of candidateTimes) {
        const conflictResult = await calendarService.isTimeConflicting(
          candidateTime.toISOString() as ISODateTime,
          durationMinutes
        );

        if (conflictResult.success && !conflictResult.data.hasConflict) {
          console.log('✅ Found alternative time:', candidateTime.format());
          return success(candidateTime.toISOString() as ISODateTime);
        }
      }

      // No conflict-free time found, return original
      console.warn('No conflict-free alternative found, using original time');
      return error(new DatabaseError('No conflict-free time found'));
    } catch (err) {
      console.error('Failed to find alternative time:', err);
      return error(new DatabaseError('Failed to find alternative time', err as Error));
    }
  }

  /**
   * Generate candidate times to test for conflicts
   */
  private generateCandidateTimes(
    originalTime: ISODateTime,
    timezone: string,
    searchStart: dayjs.Dayjs,
    searchEnd: dayjs.Dayjs
  ): dayjs.Dayjs[] {
    const originalMoment = dayjs(originalTime).tz(timezone);
    const candidates: dayjs.Dayjs[] = [];

    // Strategy 1: Try times before the original time (same day)
    let candidate = originalMoment.subtract(this.options.bufferMinutes, 'minutes');
    while (candidate.isAfter(searchStart) && candidates.length < 10) {
      candidates.push(candidate);
      candidate = candidate.subtract(15, 'minutes');
    }

    // Strategy 2: Try times after the original time (same day)
    candidate = originalMoment.add(this.options.bufferMinutes, 'minutes');
    while (candidate.isBefore(searchEnd) && candidates.length < 20) {
      candidates.push(candidate);
      candidate = candidate.add(15, 'minutes');
    }

    // Strategy 3: Try the next day at the same time
    const nextDay = originalMoment.add(1, 'day');
    if (nextDay.hour() >= this.options.preferredTimeWindow.startHour && 
        nextDay.hour() < this.options.preferredTimeWindow.endHour) {
      candidates.push(nextDay);
    }

    // Strategy 4: Try common "good" times (9 AM, 11 AM, 2 PM, 4 PM)
    const commonTimes = [9, 11, 14, 16];
    for (const hour of commonTimes) {
      const commonTime = originalMoment.startOf('day').hour(hour).minute(0).second(0);
      if (commonTime.isAfter(searchStart) && commonTime.isBefore(searchEnd)) {
        candidates.push(commonTime);
      }
    }

    // Sort by proximity to original time
    candidates.sort((a, b) => {
      const diffA = Math.abs(a.valueOf() - originalMoment.valueOf());
      const diffB = Math.abs(b.valueOf() - originalMoment.valueOf());
      return diffA - diffB;
    });

    // Remove duplicates and limit to reasonable number
    const uniqueCandidates = candidates.filter((candidate, index, array) => {
      return array.findIndex(c => c.isSame(candidate, 'minute')) === index;
    });

    return uniqueCandidates.slice(0, 15);
  }

  /**
   * Get conflict avoidance status message for UI
   */
  public getConflictStatusMessage(result: ConflictAvoidanceResult): string {
    if (!result.hasConflict) {
      return '✅ No calendar conflicts detected';
    }

    const originalTime = dayjs(result.originalTime);
    const suggestedTime = dayjs(result.suggestedTime);

    if (originalTime.isSame(suggestedTime)) {
      return `⚠️ ${result.conflictReason || 'Calendar conflict detected'} - no alternative found`;
    }

    const timeDiffMinutes = suggestedTime.diff(originalTime, 'minutes');
    const direction = timeDiffMinutes > 0 ? 'later' : 'earlier';
    const diffText = Math.abs(timeDiffMinutes) < 60 
      ? `${Math.abs(timeDiffMinutes)} minutes ${direction}`
      : `${Math.abs(Math.floor(timeDiffMinutes / 60))} hours ${direction}`;

    return `🔄 Moved ${diffText} to avoid calendar conflict`;
  }

  /**
   * Check if calendar integration is available
   */
  public async isCalendarIntegrationAvailable(): Promise<boolean> {
    try {
      const providers = await calendarService.getProviders();
      return providers.some(provider => provider.isConnected);
    } catch {
      return false;
    }
  }

  /**
   * Get busy time summary for the next 24 hours
   */
  public async getBusyTimeSummary(): Promise<Result<{ busyPeriods: number; nextBusyTime?: ISODateTime }>> {
    try {
      const busySlots = await calendarService.getBusyTimeSlots();
      if (!busySlots.success) {
        return busySlots as Result<{ busyPeriods: number; nextBusyTime?: ISODateTime }>;
      }

      const now = dayjs();
      const next24Hours = now.add(24, 'hours');

      const upcomingBusySlots = busySlots.data.filter(slot => {
        const slotStart = dayjs(slot.startTime);
        return slotStart.isAfter(now) && slotStart.isBefore(next24Hours);
      });

      const result: { busyPeriods: number; nextBusyTime?: ISODateTime } = {
        busyPeriods: upcomingBusySlots.length,
      };

      if (upcomingBusySlots.length > 0) {
        result.nextBusyTime = upcomingBusySlots[0]!.startTime;
      }

      return success(result);
    } catch (err) {
      console.error('Failed to get busy time summary:', err);
      return error(new DatabaseError('Failed to get busy time summary', err as Error));
    }
  }
}

// Export singleton instance
export const calendarConflictService = CalendarConflictService.getInstance();