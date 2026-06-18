import { describe, it, expect } from '@jest/globals';

import {
  computeNextFireTs,
  shouldFireNow,
  updateNextFireTs,
  createRRule,
} from '../time';
import { toISODateTime } from '../utils';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

// Initialize dayjs plugins
dayjs.extend(utc);
dayjs.extend(timezone);

describe('Time Utilities', () => {
  const testTimezones = [
    'UTC',
    'America/New_York',
    'Europe/London',
  ];

  describe('computeNextFireTs', () => {
    it('should return original time for non-recurring reminders', () => {
      const whenTs = toISODateTime(dayjs().add(1, 'hour'));
      
      testTimezones.forEach((tz: string) => {
        const result = computeNextFireTs(whenTs, null, tz);
        expect(result).toBe(whenTs);
      });
    });

    it('should compute daily recurring reminders correctly', () => {
      const rrule = 'FREQ=DAILY;INTERVAL=1';

      testTimezones.forEach((tz: string) => {
        // Construct the scheduled time as 9:00 in the *target* timezone,
        // not the runtime's local timezone. A reminder set for 9:00 in
        // America/New_York must keep firing at 9:00 NY across recurrences.
        const baseTime = dayjs().tz(tz).hour(9).minute(0).second(0).millisecond(0);
        const whenTs = toISODateTime(baseTime);

        const result = computeNextFireTs(whenTs, rrule, tz);
        const nextFire = dayjs(result).tz(tz);

        // Result should be a valid date in the future
        expect(nextFire.isValid()).toBe(true);
        expect(nextFire.hour()).toBe(9);
        expect(nextFire.minute()).toBe(0);
      });
    });

    it('should handle invalid RRULE gracefully', () => {
      const whenTs = toISODateTime(dayjs().add(1, 'hour'));
      const invalidRRule = 'INVALID_RRULE_STRING';

      const result = computeNextFireTs(whenTs, invalidRRule, 'UTC');
      expect(result).toBe(whenTs);
    });
  });

  describe('shouldFireNow', () => {
    it('should return true for past times', () => {
      const pastTime = toISODateTime(dayjs().subtract(1, 'hour'));
      
      testTimezones.forEach((tz: string) => {
        const result = shouldFireNow(pastTime, tz);
        expect(result).toBe(true);
      });
    });

    it('should return false for future times', () => {
      const futureTime = toISODateTime(dayjs().add(1, 'hour'));
      
      testTimezones.forEach((tz: string) => {
        const result = shouldFireNow(futureTime, tz);
        expect(result).toBe(false);
      });
    });

    it('should return true for current time', () => {
      const currentTime = toISODateTime(dayjs());
      
      testTimezones.forEach((tz: string) => {
        const result = shouldFireNow(currentTime, tz, currentTime);
        expect(result).toBe(true);
      });
    });
  });

  describe('updateNextFireTs', () => {
    it('should return far future for non-recurring reminders', () => {
      const originalTime = toISODateTime(dayjs().add(1, 'hour'));
      const firedAt = toISODateTime(dayjs());
      
      testTimezones.forEach((tz: string) => {
        const result = updateNextFireTs(originalTime, null, tz, firedAt);
        const nextFire = dayjs(result);
        
        // Should be far in the future (100+ years)
        expect(nextFire.year()).toBeGreaterThan(dayjs().year() + 50);
      });
    });

    it('should compute next occurrence for recurring reminders', () => {
      const originalTime = toISODateTime(dayjs().hour(9).minute(0));
      const rrule = 'FREQ=DAILY;INTERVAL=1';
      const firedAt = toISODateTime(dayjs());
      
      testTimezones.forEach((tz: string) => {
        const result = updateNextFireTs(originalTime, rrule, tz, firedAt);
        const nextFire = dayjs(result).tz(tz);
        
        // Should be a valid future date
        expect(nextFire.isValid()).toBe(true);
        expect(nextFire.isAfter(dayjs())).toBe(true);
      });
    });
  });

  describe('createRRule object', () => {
    it('should create daily RRULE', () => {
      const rrule = createRRule.daily();
      expect(rrule).toContain('FREQ=DAILY');
    });

    it('should create weekly RRULE', () => {
      const rrule = createRRule.weekly();
      expect(rrule).toContain('FREQ=WEEKLY');
    });

    it('should create monthly RRULE', () => {
      const rrule = createRRule.monthly();
      expect(rrule).toContain('FREQ=MONTHLY');
    });

    it('should create daily RRULE with count', () => {
      const rrule = createRRule.daily(5);
      expect(rrule).toContain('FREQ=DAILY');
      expect(rrule).toContain('COUNT=5');
    });
  });

  describe('Edge Cases', () => {
    it('should handle timezone transitions', () => {
      // Test around daylight saving time
      const dstDate = dayjs('2024-03-10T02:00:00').tz('America/New_York');
      const whenTs = toISODateTime(dstDate);
      
      const result = computeNextFireTs(whenTs, 'FREQ=DAILY;INTERVAL=1', 'America/New_York');
      const nextFire = dayjs(result).tz('America/New_York');
      
      expect(nextFire.isValid()).toBe(true);
    });

    it('should handle leap year dates', () => {
      const leapDate = dayjs('2024-02-29T12:00:00');
      const whenTs = toISODateTime(leapDate);
      
      const result = computeNextFireTs(whenTs, 'FREQ=YEARLY;INTERVAL=1', 'UTC');
      const nextFire = dayjs(result);
      
      expect(nextFire.isValid()).toBe(true);
      expect(nextFire.year()).toBeGreaterThan(2024);
    });

    it('should handle invalid dates gracefully', () => {
      const invalidDate = 'invalid-date-string' as any;
      
      // Should not throw errors
      expect(() => {
        const result = shouldFireNow(invalidDate, 'UTC');
        expect(typeof result).toBe('boolean');
      }).not.toThrow();
    });
  });
});