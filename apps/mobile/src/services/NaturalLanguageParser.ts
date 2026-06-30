import * as chrono from 'chrono-node';
import { RRule } from 'rrule';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { toISODateTime } from '@dontforget/shared';
import type { ISODateTime } from '@dontforget/shared';

// Initialize dayjs plugins
dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * Parsed information from natural language input
 */
export interface ParsedTask {
  title: string;
  datetime?: ISODateTime | undefined;
  hasReminder: boolean;
  recurrenceRule?: string | undefined;
  recurrenceDescription?: string | undefined;
  priority: number;
  confidenceScore: number;
  confidenceFlags: {
    needsConfirmation: boolean;
    isAmbiguousTime: boolean;
    isIncomplete: boolean;
  };
}

/**
 * Recurrence pattern detection
 */
interface RecurrencePattern {
  type: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'weekdays' | 'custom';
  interval?: number | undefined;
  days?: string[] | undefined; // For weekly patterns: ['MO', 'WE', 'FR']
  monthDay?: number | undefined; // For monthly patterns: 1-31
  hour?: number | undefined;
  minute?: number | undefined;
  description: string;
}

/**
 * Natural language parser for creating tasks with reminders
 */
export class NaturalLanguageParser {
  private timezone: string;

  constructor(timezone: string = 'UTC') {
    this.timezone = timezone;
  }

  /**
   * Parse natural language input into structured task data
   */
  parse(input: string, referenceTime?: ISODateTime): ParsedTask {
    const referenceDate = referenceTime 
      ? dayjs(referenceTime).tz(this.timezone).toDate()
      : dayjs().tz(this.timezone).toDate();

    // Clean and normalize input
    const cleanInput = this.cleanInput(input);
    
    // Extract recurrence pattern first (affects datetime parsing)
    const recurrencePattern = this.detectRecurrence(cleanInput);
    
    // Parse datetime with chrono
    const referenceOffsetMinutes = dayjs(referenceDate).tz(this.timezone).utcOffset();
    const chronoResults = chrono.parse(cleanInput, {
      instant: referenceDate,
      timezone: referenceOffsetMinutes,
    });
    let datetime: ISODateTime | undefined;
    let hasReminder = false;

    if (chronoResults.length > 0 && chronoResults[0]?.start) {
      const parsedDate = chronoResults[0].start.date();
      datetime = toISODateTime(dayjs(parsedDate).tz(this.timezone));
      hasReminder = true;
    } else if (recurrencePattern) {
      // For recurrence without specific time, use default time or pattern time
      const defaultTime = this.getDefaultTimeForRecurrence(recurrencePattern, referenceDate);
      datetime = toISODateTime(dayjs(defaultTime).tz(this.timezone));
      hasReminder = true;
    }

    // Extract title by removing time and recurrence phrases
    const title = this.extractTitle(cleanInput, chronoResults, recurrencePattern);

    // Determine priority from keywords
    const priority = this.extractPriority(cleanInput);

    // Build RRULE if recurrence detected
    let recurrenceRule: string | undefined;
    if (recurrencePattern && datetime) {
      recurrenceRule = this.buildRRule(recurrencePattern, dayjs(datetime).tz(this.timezone));
    }

    return {
      title,
      datetime,
      hasReminder,
      recurrenceRule,
      recurrenceDescription: recurrencePattern?.description,
      priority,
      confidenceScore: this.calculateConfidenceScore(cleanInput, chronoResults, recurrencePattern),
      confidenceFlags: this.calculateConfidenceFlags(cleanInput, chronoResults, recurrencePattern),
    };
  }

  /**
   * Clean and normalize input text
   */
  private cleanInput(input: string): string {
    return input
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ')
      // Normalize common variations
      .replace(/\btomorrow\b/g, 'tomorrow')
      .replace(/\btonight\b/g, 'tonight')
      .replace(/\beveryday\b/g, 'every day')
      .replace(/\bevery\s+day\b/g, 'every day');
  }

  /**
   * Detect recurrence patterns in the input
   */
  private detectRecurrence(input: string): RecurrencePattern | null {
    // Daily patterns
    if (/every\s+day\b|daily/.test(input)) {
      return { type: 'daily', interval: 1, description: 'daily' };
    }

    const everyOtherDayMatch = input.match(/every\s+other\s+day/);
    if (everyOtherDayMatch) {
      return { type: 'daily', interval: 2, description: 'every other day' };
    }

    const everyDaysMatch = input.match(/every\s+(\d+)\s+days?/);
    if (everyDaysMatch && everyDaysMatch[1]) {
      const interval = parseInt(everyDaysMatch[1]);
      return { type: 'daily', interval, description: `every ${interval} days` };
    }

    const everyMonthsMatch = input.match(/every\s+(\d+)\s+months?/);
    if (everyMonthsMatch && everyMonthsMatch[1]) {
      const interval = parseInt(everyMonthsMatch[1]);
      return { type: 'monthly', interval, description: `every ${interval} months` };
    }

    if (/weekdays?|every\s+weekday/.test(input)) {
      return {
        type: 'weekdays',
        days: ['MO', 'TU', 'WE', 'TH', 'FR'],
        description: 'weekdays',
      };
    }

    const multiWeekdayMatch = input.match(
      /every\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\s+and\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)/
    );
    if (multiWeekdayMatch && multiWeekdayMatch[1] && multiWeekdayMatch[2]) {
      const firstDay = this.dayNameToRRule(multiWeekdayMatch[1]);
      const secondDay = this.dayNameToRRule(multiWeekdayMatch[2]);
      return {
        type: 'weekly',
        interval: 1,
        days: [firstDay, secondDay],
        description: `every ${multiWeekdayMatch[1]} and ${multiWeekdayMatch[2]}`,
      };
    }

    // Weekly patterns
    if (/every\s+week\b|weekly/.test(input)) {
      return { type: 'weekly', interval: 1, description: 'weekly' };
    }

    const weekdayMatch = input.match(/every\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)/);
    if (weekdayMatch && weekdayMatch[1]) {
      return {
        type: 'weekly',
        interval: 1,
        days: [this.dayNameToRRule(weekdayMatch[1])],
        description: `every ${weekdayMatch[1]}`,
      };
    }

    const shortWeekdayMatch = input.match(/every\s+(mon|tue|wed|thu|fri|sat|sun)\b/);
    if (shortWeekdayMatch && shortWeekdayMatch[1]) {
      return {
        type: 'weekly',
        interval: 1,
        days: [this.shortDayToRRule(shortWeekdayMatch[1])],
        description: `every ${this.shortDayToLong(shortWeekdayMatch[1])}`,
      };
    }

    // Monthly patterns
    const monthDayMatch = input.match(/on\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?(?:\s+of\s+(?:every\s+)?month)?/);
    if (monthDayMatch && monthDayMatch[1]) {
      const day = parseInt(monthDayMatch[1]);
      return {
        type: 'monthly',
        interval: 1,
        monthDay: day,
        description: `on the ${day}${this.getOrdinalSuffix(day)} of every month`,
      };
    }

    if (/every\s+month\b|monthly/.test(input)) {
      return { type: 'monthly', interval: 1, description: 'monthly' };
    }

    // Time-specific patterns
    const nightMatch = input.match(/every\s+night(?:\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?/);
    if (nightMatch) {
      const hour = nightMatch[1] ? this.parseHour(nightMatch[1], nightMatch[3], 21) : 21;
      const minute = nightMatch[2] ? parseInt(nightMatch[2]) : 0;
      return {
        type: 'daily',
        interval: 1,
        hour,
        minute,
        description: 'every night',
      };
    }

    const morningMatch = input.match(/every\s+morning(?:\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?/);
    if (morningMatch) {
      const hour = morningMatch[1] ? this.parseHour(morningMatch[1], morningMatch[3], 9) : 9;
      const minute = morningMatch[2] ? parseInt(morningMatch[2]) : 0;
      return {
        type: 'daily',
        interval: 1,
        hour,
        minute,
        description: 'every morning',
      };
    }

    return null;
  }

  /**
   * Parse hour with AM/PM handling
   */
  private parseHour(hourStr: string, ampm?: string, defaultHour: number = 18): number {
    const hour = parseInt(hourStr) || defaultHour;
    if (ampm === 'am' && hour === 12) {return 0;}
    if (ampm === 'pm' && hour !== 12) {return hour + 12;}
    if (!ampm && hour < 12 && defaultHour > 12) {return hour + 12;} // Assume PM for evening defaults
    return hour;
  }

  /**
   * Get default time for recurrence patterns that don't specify time
   */
  private getDefaultTimeForRecurrence(pattern: RecurrencePattern, referenceDate: Date): Date {
    const baseTime = dayjs(referenceDate).tz(this.timezone);
    
    if (pattern.hour !== undefined && pattern.minute !== undefined) {
      return baseTime.hour(pattern.hour).minute(pattern.minute).second(0).millisecond(0).toDate();
    }
    
    // Default times based on pattern type
    switch (pattern.type) {
      case 'daily':
        if (pattern.description.includes('night')) {
          return baseTime.hour(21).minute(0).second(0).millisecond(0).toDate();
        }
        if (pattern.description.includes('morning')) {
          return baseTime.hour(9).minute(0).second(0).millisecond(0).toDate();
        }
        return baseTime.hour(18).minute(0).second(0).millisecond(0).toDate(); // 6 PM default
      
      case 'weekly':
      case 'weekdays':
        return baseTime.hour(18).minute(0).second(0).millisecond(0).toDate(); // 6 PM default
        
      case 'monthly':
        return baseTime.hour(9).minute(0).second(0).millisecond(0).toDate(); // 9 AM default
        
      default:
        return baseTime.hour(18).minute(0).second(0).millisecond(0).toDate(); // 6 PM default
    }
  }

  /**
   * Extract task title by removing time and recurrence phrases
   */
  private extractTitle(input: string, chronoResults: any[], recurrencePattern: RecurrencePattern | null): string {
    let title = input;

    // Remove time/date phrases conservatively to preserve semantic adjectives
    // like "early morning" and "late night" that are part of the title.
    title = title
      .replace(/\bat\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?\b/g, '')
      .replace(/\bin\s+\d+\s+(?:minutes?|hours?|days?|weeks?|months?)\b/g, '')
      .replace(/\b(?:today|tomorrow|tonight)\b/g, '')
      .replace(/\bnext\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/g, '')
      .replace(/\bon\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/g, '')
      .replace(/\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/g, '')
      .trim();

    // Remove recurrence phrases
    if (recurrencePattern) {
      const recurrencePatterns = [
        /every\s+day|daily/g,
        /every\s+\d+\s+days?/g,
        /every\s+week\b|weekly/g,
        /every\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)/g,
        /every\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\s+and\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)/g,
        /every\s+(mon|tue|wed|thu|fri|sat|sun)/g,
        /weekdays?|every\s+weekday/g,
        /every\s+month/g,
        /every\s+\d+\s+months?/g,
        /every\s+other\s+day/g,
        /on\s+(?:the\s+)?\d{1,2}(?:st|nd|rd|th)?(?:\s+of\s+(?:every\s+)?month)?/g,
        /every\s+night(?:\s+at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?)?/g,
        /every\s+morning(?:\s+at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?)?/g,
      ];

      for (const pattern of recurrencePatterns) {
        title = title.replace(pattern, '').trim();
      }
    }

    // Clean up extra whitespace and common connecting words
    title = title
      .replace(/\s+/g, ' ')
      .replace(/^(to\s+|and\s+|then\s+)/i, '')
      .replace(/\s+(at|on|in|for|with)$/, '')
      .trim();

    // Capitalize first letter
    return title.charAt(0).toUpperCase() + title.slice(1);
  }

  /**
   * Extract priority from keywords
   */
  private extractPriority(input: string): number {
    if (/urgent|asap|important|critical|high/i.test(input)) {
      return 2; // High priority
    }
    if (/low\s+priority|optional|when\s+possible|minor/i.test(input)) {
      return 0; // Low priority  
    }
    return 1; // Normal priority
  }

  /**
   * Build RRULE string from recurrence pattern
   */
  private buildRRule(pattern: RecurrencePattern, datetime: dayjs.Dayjs): string {
    const options: any = {
      freq: this.getFrequency(pattern.type),
    };

    if (pattern.interval && pattern.interval > 1) {
      options.interval = pattern.interval;
    }

    if (pattern.days && pattern.days.length > 0) {
      options.byweekday = pattern.days.map(day => RRule[day as keyof typeof RRule]);
    }

    if (pattern.monthDay) {
      options.bymonthday = pattern.monthDay;
    }

    // Set time components
    options.byhour = pattern.hour !== undefined ? pattern.hour : datetime.hour();
    options.byminute = pattern.minute !== undefined ? pattern.minute : datetime.minute();

    const rule = new RRule(options);
    return rule.toString();
  }

  /**
   * Get RRule frequency from pattern type
   */
  private getFrequency(type: string): number {
    switch (type) {
      case 'daily':
        return RRule.DAILY;
      case 'weekdays':
        return RRule.WEEKLY;
      case 'weekly':
        return RRule.WEEKLY;
      case 'monthly':
        return RRule.MONTHLY;
      case 'yearly':
        return RRule.YEARLY;
      default:
        return RRule.DAILY;
    }
  }

  /**
   * Helper methods for day name conversion
   */
  private dayNameToRRule(day: string): string {
    const mapping: { [key: string]: string } = {
      'monday': 'MO',
      'tuesday': 'TU', 
      'wednesday': 'WE',
      'thursday': 'TH',
      'friday': 'FR',
      'saturday': 'SA',
      'sunday': 'SU',
    };
    return mapping[day.toLowerCase()] || 'MO';
  }

  private shortDayToRRule(day: string): string {
    const mapping: { [key: string]: string } = {
      'mon': 'MO',
      'tue': 'TU',
      'wed': 'WE', 
      'thu': 'TH',
      'fri': 'FR',
      'sat': 'SA',
      'sun': 'SU',
    };
    return mapping[day.toLowerCase()] || 'MO';
  }

  private shortDayToLong(day: string): string {
    const mapping: { [key: string]: string } = {
      'mon': 'Monday',
      'tue': 'Tuesday',
      'wed': 'Wednesday',
      'thu': 'Thursday', 
      'fri': 'Friday',
      'sat': 'Saturday',
      'sun': 'Sunday',
    };
    return mapping[day.toLowerCase()] || 'Monday';
  }

  private getOrdinalSuffix(num: number): string {
    const j = num % 10;
    const k = num % 100;
    if (j === 1 && k !== 11) {return 'st';}
    if (j === 2 && k !== 12) {return 'nd';} 
    if (j === 3 && k !== 13) {return 'rd';}
    return 'th';
  }
  /**
   * Calculate confidence score (0-1) based on parsing quality
   */
  private calculateConfidenceScore(
    input: string,
    chronoResults: { start?: { date: () => Date } }[],
    recurrencePattern: RecurrencePattern | null
  ): number {
    let score = 1.0;
    
    // No time reference found
    if (!chronoResults.length && !recurrencePattern) {
      score *= 0.3;
    }
    
    // Check for ambiguous time references
    const ambiguousPatterns = [
      /call\s+sometime/i,
      /sometime\s+today/i,
      /later/i,
      /when i can/i,
      /eventually/i
    ];
    if (ambiguousPatterns.some(p => p.test(input))) {
      score *= 0.5;
    }
    
    // Very short input
    if (input.trim().split(/\s+/).length < 3) {
      score *= 0.7;
    }
    
    // Vague date references without time
    const hasVagueDate = /today|tomorrow|tonight/i.test(input);
    const hasTimePattern = /\b\d{1,2}(?::\d{2})?\s*(am|pm)?\b/i.test(input);
    if (hasVagueDate && !hasTimePattern) {
      score *= 0.6;
    }
    
    return Math.max(0.1, Math.min(1.0, score));
  }

  /**
   * Calculate confidence flags for parsing decisions
   */
  private calculateConfidenceFlags(
    input: string,
    _chronoResults: { start?: { date: () => Date } }[],
    _recurrencePattern: RecurrencePattern | null
  ): { needsConfirmation: boolean; isAmbiguousTime: boolean; isIncomplete: boolean } {
    const isAmbiguousTime = [
      /call\s+sometime/i,
      /sometime\s+today/i,
      /later/i,
      /when i can/i,
      /eventually/i,
    ].some(p => p.test(input));
    
    const isIncomplete = input.trim().split(/\s+/).length < 2;
    const needsConfirmation = isAmbiguousTime || isIncomplete || !_chronoResults.length;
    
    return { needsConfirmation, isAmbiguousTime, isIncomplete };
  }

}
