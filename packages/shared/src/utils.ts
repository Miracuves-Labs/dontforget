import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import type { ISODateTime, ISODate } from './types';
import { ISODateTimeSchema, ISODateSchema } from './types';

// Initialize dayjs plugins
dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * Parse and validate ISO date time string
 */
export function parseISODateTime(dateTime: string): dayjs.Dayjs | null {
  try {
    ISODateTimeSchema.parse(dateTime);
    return dayjs(dateTime);
  } catch {
    return null;
  }
}

/**
 * Parse and validate ISO date string
 */
export function parseISODate(date: string): dayjs.Dayjs | null {
  try {
    ISODateSchema.parse(date);
    return dayjs(date);
  } catch {
    return null;
  }
}

/**
 * Format date to ISO date time string
 */
export function toISODateTime(date: Date | dayjs.Dayjs): ISODateTime {
  return dayjs(date).toISOString() as ISODateTime;
}

/**
 * Format date to ISO date string (YYYY-MM-DD)
 */
export function toISODate(date: Date | dayjs.Dayjs): ISODate {
  return dayjs(date).format('YYYY-MM-DD') as ISODate;
}

/**
 * Get current timestamp as ISO string
 */
export function now(): ISODateTime {
  return dayjs().toISOString() as ISODateTime;
}

/**
 * Check if a date string is a valid ISO format
 */
export function isValidISODateTime(dateTime: string): boolean {
  return ISODateTimeSchema.safeParse(dateTime).success;
}

/**
 * Check if a date string is a valid ISO date format
 */
export function isValidISODate(date: string): boolean {
  return ISODateSchema.safeParse(date).success;
}

/**
 * Convert timezone-aware date to UTC
 */
export function toUTC(date: Date | dayjs.Dayjs, timezone?: string): dayjs.Dayjs {
  if (timezone) {
    return dayjs(date).tz(timezone).utc();
  }
  return dayjs(date).utc();
}

/**
 * Convert UTC date to specific timezone
 */
export function fromUTC(date: Date | dayjs.Dayjs | string, timezone: string): dayjs.Dayjs {
  return dayjs.utc(date).tz(timezone);
}