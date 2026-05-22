import { RRule } from 'rrule';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { toISODateTime } from '@dontforget/shared';
import type { ISODateTime, Reminder } from '@dontforget/shared';
import { ReminderRepo } from '../data/repos/ReminderRepo';

// Initialize dayjs plugins
dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * Scheduling engine options
 */
export interface SchedulingEngineOptions {
  timezone: string;
  currentTime?: ISODateTime;
  lookAheadDays?: number;
}

/**
 * Scheduling engine result
 */
export interface SchedulingResult {
  processed: number;
  updated: number;
  errors: string[];
}

/**
 * Deterministic scheduling engine that maintains nextFireTs for all reminders
 * Handles edge cases: DST transitions, month-end dates, timezone changes, clock drift
 */
export class SchedulingEngine {
  private reminderRepo: ReminderRepo;
  private timezone: string;
  private lookAheadDays: number;

  constructor(
    reminderRepo: ReminderRepo,
    timezone: string = 'UTC',
    lookAheadDays: number = 365
  ) {
    this.reminderRepo = reminderRepo;
    this.timezone = timezone;
    this.lookAheadDays = lookAheadDays;
  }

  /**
   * Recalculate nextFireTs for all active reminders
   * This method is idempotent and safe to call repeatedly
   */
  async recalculateAll(options?: SchedulingEngineOptions): Promise<SchedulingResult> {
    const tz = options?.timezone || this.timezone;
    const currentTime = options?.currentTime || toISODateTime(dayjs().tz(tz));
    const lookAhead = options?.lookAheadDays || this.lookAheadDays;

    const result: SchedulingResult = {
      processed: 0,
      updated: 0,
      errors: [],
    };

    try {
      // Get all reminders that need recalculation
      const remindersResult = await this.getAllActiveReminders();
      if (!remindersResult.success) {
        result.errors.push(`Failed to fetch reminders: ${remindersResult.error.message}`);
        return result;
      }

      const reminders = remindersResult.data;
      result.processed = reminders.length;

      for (const reminder of reminders) {
        try {
          const updatedNextFireTs = this.calculateNextFireTs(
            reminder,
            currentTime,
            tz,
            lookAhead
          );

          if (updatedNextFireTs !== reminder.nextFireTs) {
            const updateResult = await this.reminderRepo.update(
              reminder.id,
              { nextFireTs: updatedNextFireTs },
              tz
            );

            if (updateResult.success) {
              result.updated++;
            } else {
              result.errors.push(
                `Failed to update reminder ${reminder.id}: ${updateResult.error.message}`
              );
            }
          }
        } catch (error) {
          result.errors.push(
            `Error processing reminder ${reminder.id}: ${error instanceof Error ? error.message : 'Unknown error'}`
          );
        }
      }
    } catch (error) {
      result.errors.push(
        `Critical error in recalculateAll: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }

    return result;
  }

  /**
   * Calculate nextFireTs for a single reminder
   */
  calculateNextFireTs(
    reminder: Reminder,
    currentTime: ISODateTime,
    timezone: string,
    lookAheadDays: number = 365
  ): ISODateTime {
    try {
      const now = dayjs(currentTime).tz(timezone);
      const originalTime = dayjs(reminder.whenTs).tz(timezone);

      // If no recurrence rule, check if it should fire
      if (!reminder.repeatRule) {
        // If the original time is in the future, keep it
        if (originalTime.isAfter(now)) {
          return reminder.whenTs;
        }
        // If it has already fired, set it far in the future (disabled)
        if (reminder.lastFiredTs) {
          return toISODateTime(now.add(100, 'years'));
        }
        // If it's due now but hasn't fired, keep the original time
        return reminder.whenTs;
      }

      // Parse the RRULE
      const rrule = RRule.fromString(reminder.repeatRule);
      
      // Find the next occurrence after current time
      const maxDate = now.add(lookAheadDays, 'days').toDate();
      const nextOccurrence = rrule.after(now.toDate(), false);

      if (nextOccurrence && dayjs(nextOccurrence).isBefore(maxDate)) {
        return toISODateTime(dayjs(nextOccurrence).tz(timezone));
      }

      // No future occurrences within lookAhead period
      return toISODateTime(now.add(100, 'years'));
      
    } catch (error) {
      console.warn('Failed to calculate nextFireTs for reminder', reminder.id, error);
      // Fallback to original time
      return reminder.whenTs;
    }
  }

  /**
   * Handle timezone changes for all reminders
   */
  async handleTimezoneChange(
    oldTimezone: string,
    newTimezone: string,
    currentTime?: ISODateTime
  ): Promise<SchedulingResult> {
    const result: SchedulingResult = {
      processed: 0,
      updated: 0,
      errors: [],
    };

    try {
      const remindersResult = await this.getAllActiveReminders();
      if (!remindersResult.success) {
        result.errors.push(`Failed to fetch reminders: ${remindersResult.error.message}`);
        return result;
      }

      const reminders = remindersResult.data;
      result.processed = reminders.length;

      for (const reminder of reminders) {
        try {
          // Convert whenTs from old timezone to new timezone
          const oldTime = dayjs.tz(reminder.whenTs, oldTimezone);
          const newTime = oldTime.tz(newTimezone);
          const newWhenTs = toISODateTime(newTime);

          // Recalculate nextFireTs in new timezone
          const newNextFireTs = this.calculateNextFireTs(
            { ...reminder, whenTs: newWhenTs },
            currentTime || toISODateTime(dayjs().tz(newTimezone)),
            newTimezone
          );

          const updateResult = await this.reminderRepo.update(
            reminder.id,
            {
              whenTs: newWhenTs,
              nextFireTs: newNextFireTs,
            },
            newTimezone
          );

          if (updateResult.success) {
            result.updated++;
          } else {
            result.errors.push(
              `Failed to update reminder ${reminder.id}: ${updateResult.error.message}`
            );
          }
        } catch (error) {
          result.errors.push(
            `Error processing reminder ${reminder.id}: ${error instanceof Error ? error.message : 'Unknown error'}`
          );
        }
      }
    } catch (error) {
      result.errors.push(
        `Critical error in handleTimezoneChange: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }

    return result;
  }

  /**
   * Handle daylight saving time transitions
   */
  async handleDSTTransition(
    transitionTime: ISODateTime,
    timezone: string
  ): Promise<SchedulingResult> {
    // DST transitions are handled automatically by the RRule library
    // But we recalculate all reminders around the transition time
    return this.recalculateAll({
      timezone,
      currentTime: transitionTime,
    });
  }

  /**
   * Get reminders that should fire within a time window
   */
  async getRemindersToFire(
    fromTime: ISODateTime,
    toTime: ISODateTime,
    timezone: string
  ): Promise<Reminder[]> {
    try {
      const from = dayjs(fromTime).tz(timezone);
      const to = dayjs(toTime).tz(timezone);

      const allRemindersResult = await this.getAllActiveReminders();
      if (!allRemindersResult.success) {
        console.error('Failed to fetch reminders:', allRemindersResult.error);
        return [];
      }

      return allRemindersResult.data.filter(reminder => {
        const nextFire = dayjs(reminder.nextFireTs).tz(timezone);
        return nextFire.isAfter(from) && nextFire.isBefore(to);
      });
    } catch (error) {
      console.error('Error getting reminders to fire:', error);
      return [];
    }
  }

  /**
   * Mark reminder as fired and update nextFireTs
   */
  async markReminderFired(
    reminderId: string,
    firedAt: ISODateTime,
    timezone: string
  ): Promise<boolean> {
    try {
      const result = await this.reminderRepo.markFired(reminderId, firedAt, timezone);
      return result.success;
    } catch (error) {
      console.error('Error marking reminder as fired:', error);
      return false;
    }
  }

  /**
   * Validate RRULE string
   */
  static validateRRule(rruleString: string): boolean {
    try {
      if (!rruleString || !rruleString.trim()) {
        return false;
      }

      RRule.fromString(rruleString);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Preview next N occurrences of a recurring reminder
   */
  static previewOccurrences(
    whenTs: ISODateTime,
    rruleString: string,
    timezone: string,
    count: number = 5
  ): ISODateTime[] {
    try {
      if (!rruleString || !rruleString.trim()) {
        return [];
      }

      const isUtcTimezone = timezone.toUpperCase() === 'UTC';
      const startDate = isUtcTimezone
        ? dayjs.utc(whenTs).toDate()
        : this.toFloatingDate(whenTs, timezone);
      const parsedRule = RRule.fromString(rruleString);
      const rrule = new RRule({
        ...parsedRule.origOptions,
        dtstart: startDate,
        ...(isUtcTimezone ? { tzid: 'UTC' } : {}),
      });

      const occurrences = rrule
        .all((_, i) => i < count + 1)
        .filter((date) => dayjs.utc(date).isAfter(dayjs.utc(startDate)))
        .slice(0, count);

      if (isUtcTimezone) {
        return occurrences.map((date) => toISODateTime(dayjs.utc(date)));
      }

      return occurrences.map((date) => toISODateTime(this.fromFloatingDate(date, timezone)));
    } catch (error) {
      console.warn('Failed to preview occurrences:', error);
      return [];
    }
  }

  /**
   * Convert an absolute timestamp into RRule "floating" date semantics.
   */
  private static toFloatingDate(whenTs: ISODateTime, timezone: string): Date {
    const local = dayjs(whenTs).tz(timezone);
    return new Date(
      Date.UTC(
        local.year(),
        local.month(),
        local.date(),
        local.hour(),
        local.minute(),
        local.second(),
        local.millisecond()
      )
    );
  }

  /**
   * Convert an RRule floating date back into a real instant for a timezone.
   */
  private static fromFloatingDate(date: Date, timezone: string): dayjs.Dayjs {
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    const hour = String(date.getUTCHours()).padStart(2, '0');
    const minute = String(date.getUTCMinutes()).padStart(2, '0');
    const second = String(date.getUTCSeconds()).padStart(2, '0');
    return dayjs.tz(`${year}-${month}-${day}T${hour}:${minute}:${second}`, timezone);
  }

  /**
   * Handle month-end edge cases (e.g., Feb 29 in non-leap years)
   */
  private handleMonthEndEdgeCase(
    originalDate: dayjs.Dayjs,
    targetMonth: number,
    targetYear: number,
    timezone: string
  ): dayjs.Dayjs {
    const originalDay = originalDate.date();
    const daysInTargetMonth = dayjs()
      .tz(timezone)
      .year(targetYear)
      .month(targetMonth)
      .daysInMonth();

    // If original day doesn't exist in target month, use the last day of the month
    const adjustedDay = Math.min(originalDay, daysInTargetMonth);
    
    return dayjs()
      .tz(timezone)
      .year(targetYear)
      .month(targetMonth)
      .date(adjustedDay)
      .hour(originalDate.hour())
      .minute(originalDate.minute())
      .second(originalDate.second())
      .millisecond(originalDate.millisecond());
  }

  /**
   * Get all active reminders (helper method)
   */
  private async getAllActiveReminders() {
    // For now, get all reminders. In production, you might want to filter
    // by active status or other criteria
    const countResult = await this.reminderRepo.count();
    if (!countResult.success) {
      return countResult;
    }

    // Get all reminders (we could paginate this for large datasets)
    return this.reminderRepo.findByType('time').then(timeResult => {
      if (!timeResult.success) return timeResult;
      
      return this.reminderRepo.findByType('location').then(locationResult => {
        if (!locationResult.success) return locationResult;
        
        return {
          success: true as const,
          data: [...timeResult.data, ...locationResult.data],
        };
      });
    });
  }

  /**
   * Update timezone for the engine
   */
  setTimezone(timezone: string): void {
    this.timezone = timezone;
  }

  /**
   * Get current timezone
   */
  getTimezone(): string {
    return this.timezone;
  }
}