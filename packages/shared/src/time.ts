import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { RRule } from 'rrule';
import type { ISODateTime } from './types';
import { toISODateTime } from './utils';

// Initialize dayjs plugins
dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * Compute the next fire time for a reminder
 * @param whenTs - The original scheduled time
 * @param repeatRule - Optional iCal RRULE string for recurring reminders
 * @param tz - IANA timezone string
 * @param fromTime - Current time to compute from (defaults to now)
 * @returns Next fire time as ISO string
 */
export function computeNextFireTs(
  whenTs: ISODateTime,
  repeatRule?: string | null,
  tz: string = 'UTC',
  fromTime?: ISODateTime
): ISODateTime {
  const now = fromTime ? dayjs(fromTime).tz(tz) : dayjs().tz(tz);
  const scheduledTime = dayjs(whenTs).tz(tz);

  // If no repeat rule, just return the scheduled time
  if (!repeatRule) {
    return toISODateTime(scheduledTime);
  }

  try {
    // Parse the RRULE anchored on the scheduled time so recurrence
    // preserves the user-intended wall-clock hour in the target tz.
    // Without DTSTART, rrule defaults to the Unix epoch (midnight UTC)
    // and occurrences drift across timezone boundaries.
    const rruleStr = repeatRule.includes('DTSTART')
      ? repeatRule
      : `DTSTART:${scheduledTime.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}\n${repeatRule}`;
    const rrule = RRule.fromString(rruleStr);

    // Find the next occurrence at or after the current time
    const nextOccurrence = rrule.after(now.toDate(), true);

    if (nextOccurrence) {
      return toISODateTime(dayjs(nextOccurrence).tz(tz));
    }

    // If no future occurrence, return the original time
    return toISODateTime(scheduledTime);
  } catch (error) {
    // If RRULE parsing fails, fall back to original time
    console.warn('Failed to parse RRULE:', repeatRule, error);
    return toISODateTime(scheduledTime);
  }
}

/**
 * Check if a reminder should fire now
 * @param nextFireTs - The next scheduled fire time
 * @param tz - IANA timezone string
 * @param currentTime - Current time (defaults to now)
 * @returns true if the reminder should fire
 */
export function shouldFireNow(
  nextFireTs: ISODateTime,
  tz: string = 'UTC',
  currentTime?: ISODateTime
): boolean {
  const now = currentTime ? dayjs(currentTime).tz(tz) : dayjs().tz(tz);
  const fireTime = dayjs(nextFireTs).tz(tz);
  
  return now.isAfter(fireTime) || now.isSame(fireTime);
}

/**
 * Update the next fire time after a reminder has fired
 * @param whenTs - Original scheduled time
 * @param repeatRule - Optional iCal RRULE string
 * @param tz - IANA timezone string
 * @param firedAt - When the reminder actually fired
 * @returns Updated next fire time
 */
export function updateNextFireTs(
  whenTs: ISODateTime,
  repeatRule?: string | null,
  tz: string = 'UTC',
  firedAt?: ISODateTime
): ISODateTime {
  if (!repeatRule) {
    // Non-repeating reminder, no next fire time
    return toISODateTime(dayjs(whenTs).tz(tz).add(100, 'years'));
  }

  const firedTime = firedAt ? dayjs(firedAt).tz(tz) : dayjs().tz(tz);
  return computeNextFireTs(whenTs, repeatRule, tz, toISODateTime(firedTime));
}

/**
 * Get all reminders that should fire between two times
 * @param reminders - Array of reminders with nextFireTs
 * @param startTime - Start of time range
 * @param endTime - End of time range  
 * @param tz - IANA timezone string
 * @returns Array of reminder IDs that should fire
 */
export function findDueReminders<T extends { nextFireTs: ISODateTime; id: string }>(
  reminders: T[],
  startTime: ISODateTime,
  endTime: ISODateTime,
  tz: string = 'UTC'
): T[] {
  const start = dayjs(startTime).tz(tz);
  const end = dayjs(endTime).tz(tz);

  return reminders.filter(reminder => {
    const fireTime = dayjs(reminder.nextFireTs).tz(tz);
    return fireTime.isAfter(start) && fireTime.isBefore(end) || fireTime.isSame(start) || fireTime.isSame(end);
  });
}

/**
 * Create a simple RRULE string for common patterns
 */
export const createRRule = {
  daily: (count?: number): string => {
    const rule = new RRule({
      freq: RRule.DAILY,
      count: count ?? null,
    });
    return rule.toString();
  },
  
  weekly: (count?: number): string => {
    const rule = new RRule({
      freq: RRule.WEEKLY,
      count: count ?? null,
    });
    return rule.toString();
  },
  
  monthly: (count?: number): string => {
    const rule = new RRule({
      freq: RRule.MONTHLY,
      count: count ?? null,
    });
    return rule.toString();
  }
};