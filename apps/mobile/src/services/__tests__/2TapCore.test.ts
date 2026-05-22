import { NaturalLanguageParser } from '../NaturalLanguageParser';
import { SchedulingEngine } from '../SchedulingEngine';
import { TaskCreationService } from '../TaskCreationService';
import { toISODateTime } from '@dontforget/shared';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

// Initialize dayjs plugins
dayjs.extend(utc);
dayjs.extend(timezone);

describe('NaturalLanguageParser', () => {
  let parser: NaturalLanguageParser;
  const testTimezone = 'America/New_York';
  const referenceTime = toISODateTime(dayjs('2024-01-15T10:00:00').tz(testTimezone));

  beforeEach(() => {
    parser = new NaturalLanguageParser(testTimezone);
  });

  describe('Basic parsing functionality', () => {
    test('should parse simple task without time', () => {
      const result = parser.parse('Buy groceries', referenceTime);
      
      expect(result.title).toBe('Buy groceries');
      expect(result.hasReminder).toBe(false);
      expect(result.datetime).toBeUndefined();
      expect(result.priority).toBe(1); // normal priority
    });

    test('should parse task with specific time', () => {
      const result = parser.parse('Call mom at 3pm', referenceTime);
      
      expect(result.title).toBe('Call mom');
      expect(result.hasReminder).toBe(true);
      expect(result.datetime).toBeDefined();
      
      if (result.datetime) {
        const parsedTime = dayjs(result.datetime).tz(testTimezone);
        expect(parsedTime.hour()).toBe(15); // 3 PM
        expect(parsedTime.minute()).toBe(0);
      }
    });

    test('should parse task with relative time', () => {
      const result = parser.parse('Meeting in 2 hours', referenceTime);
      
      expect(result.title).toBe('Meeting');
      expect(result.hasReminder).toBe(true);
      expect(result.datetime).toBeDefined();
      
      if (result.datetime) {
        const parsedTime = dayjs(result.datetime).tz(testTimezone);
        const expectedTime = dayjs(referenceTime).tz(testTimezone).add(2, 'hours');
        expect(parsedTime.hour()).toBe(expectedTime.hour());
      }
    });
  });

  describe('Date parsing test matrix (25+ phrases)', () => {
    const testCases = [
      // Specific times
      { input: 'Dentist Friday at 3pm', expectTime: true, expectTitle: 'Dentist' },
      { input: 'Call mom at 6:30pm', expectTime: true, expectTitle: 'Call mom' },
      { input: 'Meeting tomorrow at 9am', expectTime: true, expectTitle: 'Meeting' },
      { input: 'Lunch today at noon', expectTime: true, expectTitle: 'Lunch' },
      { input: 'Dinner tonight at 7', expectTime: true, expectTitle: 'Dinner' },
      
      // Relative times
      { input: 'Call mom in 2 hours', expectTime: true, expectTitle: 'Call mom' },
      { input: 'Meeting in 30 minutes', expectTime: true, expectTitle: 'Meeting' },
      { input: 'Reminder in 1 hour', expectTime: true, expectTitle: 'Reminder' },
      { input: 'Follow up in 2 days', expectTime: true, expectTitle: 'Follow up' },
      { input: 'Check email in 15 minutes', expectTime: true, expectTitle: 'Check email' },
      
      // Day references
      { input: 'Appointment on Monday', expectTime: true, expectTitle: 'Appointment' },
      { input: 'Meeting next Tuesday', expectTime: true, expectTitle: 'Meeting' },
      { input: 'Call on Wednesday morning', expectTime: true, expectTitle: 'Call' },
      { input: 'Gym session Thursday evening', expectTime: true, expectTitle: 'Gym session' },
      { input: 'Presentation next Friday', expectTime: true, expectTitle: 'Presentation' },
      
      // Recurring patterns
      { input: 'Take medication every day at 8am', expectTime: true, expectTitle: 'Take medication', expectRecurrence: true },
      { input: 'Team meeting every Monday at 10am', expectTime: true, expectTitle: 'Team meeting', expectRecurrence: true },
      { input: 'Gym every Tuesday and Thursday', expectTime: true, expectTitle: 'Gym', expectRecurrence: true },
      { input: 'Pay rent on the 1st every month', expectTime: true, expectTitle: 'Pay rent', expectRecurrence: true },
      { input: 'Doctor checkup every 3 months', expectTime: true, expectTitle: 'Doctor checkup', expectRecurrence: true },
      
      // Priority indicators
      { input: 'Important presentation tomorrow', expectTime: true, expectTitle: 'presentation', expectPriority: 2 },
      { input: 'Urgent call to client', expectTime: false, expectTitle: 'call to client', expectPriority: 2 },
      { input: 'High priority meeting at 2pm', expectTime: true, expectTitle: 'meeting', expectPriority: 2 },
      { input: 'Low priority email review', expectTime: false, expectTitle: 'email review', expectPriority: 0 },
      
      // Edge cases
      { input: 'Breakfast tomorrow morning at 8', expectTime: true, expectTitle: 'Breakfast' },
      { input: 'Late night snack at 11:30pm', expectTime: true, expectTitle: 'Late night snack' },
      { input: 'Early morning jog at 6am', expectTime: true, expectTitle: 'Early morning jog' },
      { input: 'Weekend grocery shopping Saturday', expectTime: true, expectTitle: 'Weekend grocery shopping' },
      { input: 'Monthly budget review on the 15th', expectTime: true, expectTitle: 'Monthly budget review' },
      
      // Complex phrases
      { input: 'Pick up kids from school every weekday at 3:15pm', expectTime: true, expectTitle: 'Pick up kids from school', expectRecurrence: true },
      { input: 'Water plants every other day in the morning', expectTime: true, expectTitle: 'Water plants', expectRecurrence: true },
      { input: 'Important board meeting next Monday at 9:30am', expectTime: true, expectTitle: 'board meeting', expectPriority: 2 },
    ];

    testCases.forEach(({ input, expectTime, expectTitle, expectRecurrence, expectPriority }, index) => {
      test(`should parse: "${input}" (case ${index + 1})`, () => {
        const result = parser.parse(input, referenceTime);
        
        // Check title contains expected words
        expect(result.title.toLowerCase()).toContain(expectTitle.toLowerCase());
        
        // Check time expectation
        if (expectTime) {
          expect(result.hasReminder).toBe(true);
          expect(result.datetime).toBeDefined();
        } else {
          expect(result.hasReminder).toBe(false);
        }
        
        // Check recurrence expectation
        if (expectRecurrence) {
          expect(result.recurrenceRule).toBeDefined();
          expect(result.recurrenceDescription).toBeDefined();
        }
        
        // Check priority expectation
        if (expectPriority !== undefined) {
          expect(result.priority).toBe(expectPriority);
        }
      });
    });
  });

  describe('Recurrence pattern detection', () => {
    test('should detect daily recurrence', () => {
      const result = parser.parse('Take pills every day at 8am', referenceTime);
      
      expect(result.recurrenceRule).toBeDefined();
      expect(result.recurrenceRule).toContain('FREQ=DAILY');
      expect(result.recurrenceDescription).toContain('daily');
    });

    test('should detect weekly recurrence', () => {
      const result = parser.parse('Team meeting every Monday at 10am', referenceTime);
      
      expect(result.recurrenceRule).toBeDefined();
      expect(result.recurrenceRule).toContain('FREQ=WEEKLY');
      expect(result.recurrenceRule).toContain('BYDAY=MO');
    });

    test('should detect monthly recurrence', () => {
      const result = parser.parse('Pay rent on the 1st every month', referenceTime);
      
      expect(result.recurrenceRule).toBeDefined();
      expect(result.recurrenceRule).toContain('FREQ=MONTHLY');
      expect(result.recurrenceRule).toContain('BYMONTHDAY=1');
    });

    test('should detect weekday-only recurrence', () => {
      const result = parser.parse('Commute reminder every weekday at 8am', referenceTime);
      
      expect(result.recurrenceRule).toBeDefined();
      expect(result.recurrenceRule).toContain('FREQ=WEEKLY');
      expect(result.recurrenceRule).toContain('BYDAY=MO,TU,WE,TH,FR');
    });
  });

  describe('Priority detection', () => {
    const priorityTestCases = [
      { input: 'urgent meeting tomorrow', expectedPriority: 2 },
      { input: 'important call at 3pm', expectedPriority: 2 },
      { input: 'high priority task today', expectedPriority: 2 },
      { input: 'critical deadline Friday', expectedPriority: 2 },
      { input: 'low priority email review', expectedPriority: 0 },
      { input: 'minor update needed', expectedPriority: 0 },
      { input: 'regular meeting tomorrow', expectedPriority: 1 },
      { input: 'lunch with friend', expectedPriority: 1 },
    ];

    priorityTestCases.forEach(({ input, expectedPriority }) => {
      test(`should detect priority in: "${input}"`, () => {
        const result = parser.parse(input, referenceTime);
        expect(result.priority).toBe(expectedPriority);
      });
    });
  });

  describe('Edge cases and error handling', () => {
    test('should handle empty input', () => {
      const result = parser.parse('', referenceTime);
      expect(result.title).toBe('');
      expect(result.hasReminder).toBe(false);
    });

    test('should handle whitespace-only input', () => {
      const result = parser.parse('   ', referenceTime);
      expect(result.title).toBe('');
      expect(result.hasReminder).toBe(false);
    });

    test('should handle very short input', () => {
      const result = parser.parse('Go', referenceTime);
      expect(result.title).toBe('Go');
      expect(result.hasReminder).toBe(false);
    });

    test('should handle very long input', () => {
      const longInput = 'This is a very long task description that contains many words and should be parsed correctly even though it is quite lengthy and might contain multiple time references like tomorrow at 3pm and next week';
      const result = parser.parse(longInput, referenceTime);
      
      expect(result.title).toBeDefined();
      expect(result.title.length).toBeGreaterThan(0);
      expect(result.hasReminder).toBe(true); // Should detect time reference
    });

    test('should handle multiple time references', () => {
      const result = parser.parse('Meeting tomorrow at 2pm and also Friday at 4pm', referenceTime);
      
      expect(result.title).toBeDefined();
      expect(result.hasReminder).toBe(true);
      expect(result.datetime).toBeDefined();
    });

    test('should handle ambiguous time references', () => {
      const result = parser.parse('Call sometime today', referenceTime);
      
      expect(result.title).toContain('Call');
      expect(result.hasReminder).toBe(true);
      expect(result.datetime).toBeDefined();
    });
  });
});

describe('SchedulingEngine', () => {
  describe('RRULE to nextFireTs calculations', () => {
    test('should calculate next daily occurrence', () => {
      const rrule = 'FREQ=DAILY;BYHOUR=8;BYMINUTE=0';
      const currentTime = toISODateTime(dayjs('2024-01-15T10:00:00').tz('UTC'));
      
      expect(SchedulingEngine.validateRRule(rrule)).toBe(true);
      
      const occurrences = SchedulingEngine.previewOccurrences(
        currentTime,
        rrule,
        'UTC',
        3
      );
      
      expect(occurrences).toHaveLength(3);
      expect(dayjs(occurrences[0]).tz('UTC').hour()).toBe(8);
    });

    test('should calculate next weekly occurrence', () => {
      const rrule = 'FREQ=WEEKLY;BYDAY=MO;BYHOUR=10;BYMINUTE=0';
      const currentTime = toISODateTime(dayjs('2024-01-15T10:00:00').tz('UTC')); // Monday
      
      expect(SchedulingEngine.validateRRule(rrule)).toBe(true);
      
      const occurrences = SchedulingEngine.previewOccurrences(
        currentTime,
        rrule,
        'UTC',
        3
      );
      
      expect(occurrences).toHaveLength(3);
      occurrences.forEach(occurrence => {
        expect(dayjs(occurrence).day()).toBe(1); // Monday
      });
    });

    test('should calculate next monthly occurrence', () => {
      const rrule = 'FREQ=MONTHLY;BYMONTHDAY=1;BYHOUR=9;BYMINUTE=0';
      const currentTime = toISODateTime(dayjs('2024-01-15T10:00:00').tz('UTC'));
      
      expect(SchedulingEngine.validateRRule(rrule)).toBe(true);
      
      const occurrences = SchedulingEngine.previewOccurrences(
        currentTime,
        rrule,
        'UTC',
        3
      );
      
      expect(occurrences).toHaveLength(3);
      occurrences.forEach(occurrence => {
        expect(dayjs(occurrence).date()).toBe(1); // 1st of month
      });
    });
  });

  describe('Timezone handling', () => {
    test('should handle timezone transitions correctly', () => {
      const rrule = 'FREQ=DAILY;BYHOUR=8;BYMINUTE=0';
      const currentTime = toISODateTime(dayjs('2024-03-10T10:00:00').tz('America/New_York')); // Around DST
      
      const occurrences = SchedulingEngine.previewOccurrences(
        currentTime,
        rrule,
        'America/New_York',
        5
      );
      
      expect(occurrences).toHaveLength(5);
      
      // All should be at 8 AM local time regardless of DST
      occurrences.forEach(occurrence => {
        const localTime = dayjs(occurrence).tz('America/New_York');
        expect(localTime.hour()).toBe(8);
      });
    });

    test('should handle local timezone recurrence conversion', () => {
      const rrule = 'FREQ=DAILY;BYHOUR=12;BYMINUTE=0'; // Noon America/New_York local
      const utcTime = toISODateTime(dayjs('2024-01-15T08:00:00').tz('UTC'));
      
      const occurrences = SchedulingEngine.previewOccurrences(
        utcTime,
        rrule,
        'America/New_York', // EST = UTC-5
        3
      );
      
      expect(occurrences).toHaveLength(3);
      
      occurrences.forEach(occurrence => {
        const nyTime = dayjs(occurrence).tz('America/New_York');
        const utcTime = dayjs(occurrence).tz('UTC');
        
        // Should be 12:00 EST = 17:00 UTC
        expect(utcTime.hour()).toBe(17);
        expect(nyTime.hour()).toBe(12);
      });
    });
  });

  describe('Edge cases', () => {
    test('should handle invalid RRULE strings', () => {
      expect(SchedulingEngine.validateRRule('INVALID_RRULE')).toBe(false);
      expect(SchedulingEngine.validateRRule('')).toBe(false);
      expect(SchedulingEngine.validateRRule('FREQ=INVALID')).toBe(false);
    });

    test('should handle month-end dates correctly', () => {
      // Test February 29 in leap year vs non-leap year
      const rrule = 'FREQ=MONTHLY;BYMONTHDAY=29;BYHOUR=10;BYMINUTE=0';
      const currentTime = toISODateTime(dayjs('2024-01-15T10:00:00').tz('UTC')); // 2024 is leap year
      
      const occurrences = SchedulingEngine.previewOccurrences(
        currentTime,
        rrule,
        'UTC',
        15 // Get enough to span into 2025 (non-leap year)
      );
      
      expect(occurrences.length).toBeGreaterThan(0);
      
      // Should handle February correctly
      const februaryOccurrences = occurrences.filter(occ => 
        dayjs(occ).month() === 1 // February (0-indexed)
      );
      
      expect(februaryOccurrences.length).toBeGreaterThan(0);
    });
  });
});

describe('Integration Tests', () => {
  describe('End-to-end parsing and scheduling', () => {
    test('should handle complete workflow for recurring task', async () => {
      const parser = new NaturalLanguageParser('America/New_York');
      const input = 'Take medication every day at 8am';
      const referenceTime = toISODateTime(dayjs('2024-01-15T10:00:00').tz('America/New_York'));
      
      // Parse the input
      const parsed = parser.parse(input, referenceTime);
      
      expect(parsed.title).toBe('Take medication');
      expect(parsed.hasReminder).toBe(true);
      expect(parsed.recurrenceRule).toBeDefined();
      
      // Validate the RRULE
      if (parsed.recurrenceRule) {
        expect(SchedulingEngine.validateRRule(parsed.recurrenceRule)).toBe(true);
        
        // Preview next occurrences
        const occurrences = SchedulingEngine.previewOccurrences(
          parsed.datetime!,
          parsed.recurrenceRule,
          'America/New_York',
          7
        );
        
        expect(occurrences).toHaveLength(7);
        
        // All should be at 8 AM
        occurrences.forEach(occurrence => {
          const localTime = dayjs(occurrence).tz('America/New_York');
          expect(localTime.hour()).toBe(8);
          expect(localTime.minute()).toBe(0);
        });
        
        // Should be consecutive days
        for (let i = 0; i < occurrences.length - 1; i++) {
          const current = dayjs(occurrences[i]);
          const next = dayjs(occurrences[i + 1]);
          expect(next.diff(current, 'days')).toBe(1);
        }
      }
    });

    test('should handle timezone-aware scheduling', () => {
      const parser = new NaturalLanguageParser('Pacific/Honolulu');
      const input = 'Meeting tomorrow at 2pm';
      const referenceTime = toISODateTime(dayjs('2024-01-15T10:00:00').tz('Pacific/Honolulu'));
      
      const parsed = parser.parse(input, referenceTime);
      
      expect(parsed.title).toBe('Meeting');
      expect(parsed.hasReminder).toBe(true);
      expect(parsed.datetime).toBeDefined();
      
      if (parsed.datetime) {
        const hawaiiTime = dayjs(parsed.datetime).tz('Pacific/Honolulu');
        const utcTime = dayjs(parsed.datetime).tz('UTC');
        
        expect(hawaiiTime.hour()).toBe(14); // 2 PM Hawaii time
        expect(utcTime.hour()).toBe(0); // Should be midnight UTC (Hawaii is UTC-10)
      }
    });

    test('should handle complex recurring patterns', () => {
      const testCases = [
        {
          input: 'Team standup every weekday at 9am',
          expectedFreq: 'WEEKLY',
          expectedDays: ['MO', 'TU', 'WE', 'TH', 'FR'],
        },
        {
          input: 'Gym session every Monday and Wednesday at 6pm',
          expectedFreq: 'WEEKLY',
          expectedDays: ['MO', 'WE'],
        },
        {
          input: 'Monthly report on the 15th at 10am',
          expectedFreq: 'MONTHLY',
          expectedMonthDay: 15,
        },
      ];

      const parser = new NaturalLanguageParser('America/New_York');
      const referenceTime = toISODateTime(dayjs('2024-01-15T10:00:00').tz('America/New_York'));

      testCases.forEach(({ input, expectedFreq, expectedDays, expectedMonthDay }) => {
        const parsed = parser.parse(input, referenceTime);
        
        expect(parsed.recurrenceRule).toBeDefined();
        
        if (parsed.recurrenceRule) {
          expect(parsed.recurrenceRule).toContain(`FREQ=${expectedFreq}`);
          
          if (expectedDays) {
            expectedDays.forEach(day => {
              expect(parsed.recurrenceRule).toContain(day);
            });
          }
          
          if (expectedMonthDay) {
            expect(parsed.recurrenceRule).toContain(`BYMONTHDAY=${expectedMonthDay}`);
          }
        }
      });
    });
  });

  describe('Performance and edge cases', () => {
    test('should handle large number of parsing requests', () => {
      const parser = new NaturalLanguageParser('UTC');
      const referenceTime = toISODateTime(dayjs('2024-01-15T10:00:00').tz('UTC'));
      
      const inputs = [
        'Meeting at 2pm',
        'Call mom tomorrow',
        'Gym every Monday',
        'Pay bills on the 1st',
        'Important deadline Friday',
      ];
      
      const startTime = Date.now();
      
      // Parse 100 requests
      for (let i = 0; i < 100; i++) {
        const input = inputs[i % inputs.length];
        const result = parser.parse(input, referenceTime);
        expect(result.title).toBeDefined();
      }
      
      const endTime = Date.now();
      const totalTime = endTime - startTime;
      
      // Should complete within reasonable time (less than 1 second for 100 parses)
      expect(totalTime).toBeLessThan(1000);
    });

    test('should handle malformed input gracefully', () => {
      const parser = new NaturalLanguageParser('UTC');
      const referenceTime = toISODateTime(dayjs('2024-01-15T10:00:00').tz('UTC'));
      
      const malformedInputs = [
        '!@#$%^&*()',
        '12345',
        'at at at at',
        'every every every',
        'tomorrow yesterday today',
        'амд рер име фтер', // Non-English characters
      ];
      
      malformedInputs.forEach(input => {
        expect(() => {
          const result = parser.parse(input, referenceTime);
          expect(result).toBeDefined();
        }).not.toThrow();
      });
    });
  });
});