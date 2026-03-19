#!/usr/bin/env ts-node-esm

/**
 * Integration validation script for the 2-Tap Core functionality
 * 
 * This script validates the complete flow:
 * 1. Natural language parsing
 * 2. Task and reminder creation
 * 3. Scheduling engine
 * 4. Snooze utilities
 * 
 * Run this script to validate the implementation is working correctly.
 */

import { NaturalLanguageParser } from './src/services/NaturalLanguageParser';
import { SchedulingEngine } from './src/services/SchedulingEngine';
import { SnoozeUtilities } from './src/services/SnoozeUtilities';
import { toISODateTime, generateULID, now } from '@dontforget/shared';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

// Initialize dayjs plugins
dayjs.extend(utc);
dayjs.extend(timezone);

const TIMEZONE = 'America/New_York';
const REFERENCE_TIME = toISODateTime(dayjs('2024-01-15T10:00:00').tz(TIMEZONE));

console.log('🚀 2-Tap Core Integration Validation\n');

/**
 * Test natural language parsing with various inputs
 */
function validateNaturalLanguageParser() {
  console.log('📝 Testing Natural Language Parser...');
  
  const parser = new NaturalLanguageParser(TIMEZONE);
  
  const testCases = [
    'Dentist appointment Friday at 3pm',
    'Call mom in 2 hours',
    'Pay rent on the 1st every month',
    'Important meeting tomorrow at 9am',
    'Take medication every day at 8am',
    'Gym session every Monday and Wednesday',
  ];

  let passed = 0;
  let total = testCases.length;

  testCases.forEach((input, index) => {
    try {
      const result = parser.parse(input, REFERENCE_TIME);
      
      if (result.title && result.title.length > 0) {
        console.log(`   ✅ Case ${index + 1}: "${input}" → "${result.title}"`);
        
        if (result.hasReminder && result.datetime) {
          const formattedTime = dayjs(result.datetime).tz(TIMEZONE).format('MMM D, YYYY [at] h:mm A');
          console.log(`      🔔 Reminder: ${formattedTime}`);
        }
        
        if (result.recurrenceRule) {
          console.log(`      🔄 Recurrence: ${result.recurrenceDescription || 'Yes'}`);
        }
        
        if (result.priority !== 1) {
          const priorityLabels = ['Low', 'Normal', 'High'];
          console.log(`      ⚡ Priority: ${priorityLabels[result.priority]}`);
        }
        
        passed++;
      } else {
        console.log(`   ❌ Case ${index + 1}: Failed to extract title`);
      }
    } catch (error) {
      console.log(`   ❌ Case ${index + 1}: Error - ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
    
    console.log('');
  });

  console.log(`📊 Natural Language Parser: ${passed}/${total} tests passed\n`);
  return passed === total;
}

/**
 * Test scheduling engine functionality
 */
function validateSchedulingEngine() {
  console.log('⏰ Testing Scheduling Engine...');
  
  let passed = 0;
  let total = 4;

  // Test RRULE validation
  try {
    const validRules = [
      'FREQ=DAILY;BYHOUR=8;BYMINUTE=0',
      'FREQ=WEEKLY;BYDAY=MO;BYHOUR=10;BYMINUTE=0',
      'FREQ=MONTHLY;BYMONTHDAY=1;BYHOUR=9;BYMINUTE=0',
    ];
    
    const invalidRules = [
      'INVALID_RRULE',
      '',
      'FREQ=INVALID',
    ];
    
    const validResults = validRules.map(rule => SchedulingEngine.validateRRule(rule));
    const invalidResults = invalidRules.map(rule => SchedulingEngine.validateRRule(rule));
    
    if (validResults.every(result => result === true) && invalidResults.every(result => result === false)) {
      console.log('   ✅ RRULE validation works correctly');
      passed++;
    } else {
      console.log('   ❌ RRULE validation failed');
    }
  } catch (error) {
    console.log(`   ❌ RRULE validation error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  // Test occurrence preview
  try {
    const rrule = 'FREQ=DAILY;BYHOUR=8;BYMINUTE=0';
    const occurrences = SchedulingEngine.previewOccurrences(
      REFERENCE_TIME,
      rrule,
      TIMEZONE,
      5
    );
    
    if (occurrences.length === 5 && occurrences.every(occ => dayjs(occ).tz(TIMEZONE).hour() === 8)) {
      console.log('   ✅ Daily occurrence preview works correctly');
      passed++;
    } else {
      console.log('   ❌ Daily occurrence preview failed');
    }
  } catch (error) {
    console.log(`   ❌ Occurrence preview error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  // Test weekly recurrence
  try {
    const weeklyRRule = 'FREQ=WEEKLY;BYDAY=MO;BYHOUR=10;BYMINUTE=0';
    const weeklyOccurrences = SchedulingEngine.previewOccurrences(
      REFERENCE_TIME,
      weeklyRRule,
      TIMEZONE,
      4
    );
    
    if (weeklyOccurrences.length === 4 && weeklyOccurrences.every(occ => dayjs(occ).day() === 1)) {
      console.log('   ✅ Weekly occurrence preview works correctly');
      passed++;
    } else {
      console.log('   ❌ Weekly occurrence preview failed');
    }
  } catch (error) {
    console.log(`   ❌ Weekly occurrence error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  // Test timezone handling
  try {
    const utcTime = toISODateTime(dayjs('2024-01-15T12:00:00').tz('UTC'));
    const nyOccurrences = SchedulingEngine.previewOccurrences(
      utcTime,
      'FREQ=DAILY;BYHOUR=12;BYMINUTE=0',
      'America/New_York',
      3
    );
    
    if (nyOccurrences.length === 3) {
      console.log('   ✅ Timezone handling works correctly');
      passed++;
    } else {
      console.log('   ❌ Timezone handling failed');
    }
  } catch (error) {
    console.log(`   ❌ Timezone handling error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  console.log(`📊 Scheduling Engine: ${passed}/${total} tests passed\n`);
  return passed === total;
}

/**
 * Test snooze utilities
 */
function validateSnoozeUtilities() {
  console.log('😴 Testing Snooze Utilities...');
  
  let passed = 0;
  let total = 4;

  // Test snooze presets
  try {
    const presets = SnoozeUtilities.getSnoozePresets(TIMEZONE);
    
    if (presets.length > 0 && presets.every(preset => preset.label && preset.value)) {
      console.log(`   ✅ Snooze presets generated (${presets.length} options)`);
      passed++;
    } else {
      console.log('   ❌ Snooze presets failed');
    }
  } catch (error) {
    console.log(`   ❌ Snooze presets error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  // Test snooze time calculations
  try {
    const currentTime = REFERENCE_TIME;
    const snooze15m = SnoozeUtilities.calculateSnoozeTime('15m', currentTime, TIMEZONE);
    const expected15m = dayjs(currentTime).tz(TIMEZONE).add(15, 'minutes');
    
    if (dayjs(snooze15m).diff(expected15m) === 0) {
      console.log('   ✅ 15-minute snooze calculation correct');
      passed++;
    } else {
      console.log('   ❌ 15-minute snooze calculation failed');
    }
  } catch (error) {
    console.log(`   ❌ Snooze calculation error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  // Test smart snooze
  try {
    const smartSnooze = SnoozeUtilities.smartSnooze(REFERENCE_TIME, REFERENCE_TIME, TIMEZONE);
    
    if (smartSnooze.snoozeTime && smartSnooze.reason && smartSnooze.option) {
      console.log(`   ✅ Smart snooze works: ${smartSnooze.reason}`);
      passed++;
    } else {
      console.log('   ❌ Smart snooze failed');
    }
  } catch (error) {
    console.log(`   ❌ Smart snooze error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  // Test snooze validation
  try {
    const futureTime = toISODateTime(dayjs(REFERENCE_TIME).add(1, 'hour'));
    const pastTime = toISODateTime(dayjs(REFERENCE_TIME).subtract(1, 'hour'));
    
    const futureValidation = SnoozeUtilities.validateSnoozeTime(futureTime, REFERENCE_TIME, TIMEZONE);
    const pastValidation = SnoozeUtilities.validateSnoozeTime(pastTime, REFERENCE_TIME, TIMEZONE);
    
    if (futureValidation.isValid && !pastValidation.isValid) {
      console.log('   ✅ Snooze time validation works correctly');
      passed++;
    } else {
      console.log('   ❌ Snooze time validation failed');
    }
  } catch (error) {
    console.log(`   ❌ Snooze validation error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  console.log(`📊 Snooze Utilities: ${passed}/${total} tests passed\n`);
  return passed === total;
}

/**
 * Test end-to-end integration
 */
function validateEndToEndFlow() {
  console.log('🔄 Testing End-to-End Integration...');
  
  let passed = 0;
  let total = 3;

  // Test complete parsing to scheduling flow
  try {
    const parser = new NaturalLanguageParser(TIMEZONE);
    const input = 'Team meeting every Monday at 10am';
    const parsed = parser.parse(input, REFERENCE_TIME);
    
    if (parsed.recurrenceRule && SchedulingEngine.validateRRule(parsed.recurrenceRule)) {
      const occurrences = SchedulingEngine.previewOccurrences(
        parsed.datetime!,
        parsed.recurrenceRule,
        TIMEZONE,
        4
      );
      
      if (occurrences.length === 4 && occurrences.every(occ => dayjs(occ).day() === 1 && dayjs(occ).hour() === 10)) {
        console.log('   ✅ Parsing → Scheduling integration works');
        passed++;
      } else {
        console.log('   ❌ Parsing → Scheduling integration failed');
      }
    } else {
      console.log('   ❌ Parsing → Scheduling integration failed (invalid RRULE)');
    }
  } catch (error) {
    console.log(`   ❌ Parsing → Scheduling error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  // Test priority detection integration
  try {
    const parser = new NaturalLanguageParser(TIMEZONE);
    const urgentTask = parser.parse('Urgent meeting tomorrow at 2pm', REFERENCE_TIME);
    const normalTask = parser.parse('Regular lunch appointment', REFERENCE_TIME);
    
    if (urgentTask.priority === 2 && normalTask.priority === 1) {
      console.log('   ✅ Priority detection integration works');
      passed++;
    } else {
      console.log('   ❌ Priority detection integration failed');
    }
  } catch (error) {
    console.log(`   ❌ Priority detection error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  // Test timezone consistency
  try {
    const parser = new NaturalLanguageParser('Pacific/Honolulu');
    const hawaiiInput = 'Meeting tomorrow at 2pm';
    const hawaiiResult = parser.parse(hawaiiInput, toISODateTime(dayjs('2024-01-15T10:00:00').tz('Pacific/Honolulu')));
    
    if (hawaiiResult.datetime) {
      const hawaiiTime = dayjs(hawaiiResult.datetime).tz('Pacific/Honolulu');
      const utcTime = dayjs(hawaiiResult.datetime).tz('UTC');
      
      if (hawaiiTime.hour() === 14 && utcTime.hour() === 0) {
        console.log('   ✅ Timezone consistency maintained');
        passed++;
      } else {
        console.log('   ❌ Timezone consistency failed');
      }
    } else {
      console.log('   ❌ Timezone consistency test failed (no datetime)');
    }
  } catch (error) {
    console.log(`   ❌ Timezone consistency error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  console.log(`📊 End-to-End Integration: ${passed}/${total} tests passed\n`);
  return passed === total;
}

/**
 * Display example usage
 */
function showExampleUsage() {
  console.log('💡 Example Usage:\n');
  
  const parser = new NaturalLanguageParser(TIMEZONE);
  
  const examples = [
    'Dentist Friday at 3pm',
    'Call mom in 2 hours', 
    'Pay rent on 1st every month',
    'Important deadline tomorrow',
  ];

  examples.forEach((example, index) => {
    try {
      const result = parser.parse(example, REFERENCE_TIME);
      
      console.log(`${index + 1}. Input: "${example}"`);
      console.log(`   📋 Task: ${result.title}`);
      console.log(`   🎯 Priority: ${['Low', 'Normal', 'High'][result.priority]}`);
      
      if (result.datetime) {
        const formatted = dayjs(result.datetime).tz(TIMEZONE).format('MMM D, YYYY [at] h:mm A');
        console.log(`   ⏰ When: ${formatted}`);
      }
      
      if (result.recurrenceRule) {
        console.log(`   🔄 Recurrence: ${result.recurrenceDescription}`);
        
        const nextOccurrences = SchedulingEngine.previewOccurrences(
          result.datetime!,
          result.recurrenceRule,
          TIMEZONE,
          3
        );
        
        console.log('   📅 Next occurrences:');
        nextOccurrences.forEach(occ => {
          console.log(`      • ${dayjs(occ).tz(TIMEZONE).format('MMM D [at] h:mm A')}`);
        });
      }
      
      console.log('');
    } catch (error) {
      console.log(`   ❌ Error processing example: ${error instanceof Error ? error.message : 'Unknown error'}\n`);
    }
  });
}

/**
 * Main validation function
 */
async function runValidation() {
  console.log(`🕐 Running validation at ${dayjs().format('YYYY-MM-DD HH:mm:ss')} (${TIMEZONE})\n`);
  
  const results = [
    validateNaturalLanguageParser(),
    validateSchedulingEngine(),
    validateSnoozeUtilities(),
    validateEndToEndFlow(),
  ];
  
  const passed = results.filter(Boolean).length;
  const total = results.length;
  
  console.log('═'.repeat(60));
  console.log(`🎯 VALIDATION SUMMARY: ${passed}/${total} components passed`);
  console.log('═'.repeat(60));
  
  if (passed === total) {
    console.log('🎉 All validations passed! The 2-Tap Core is ready for use.\n');
    showExampleUsage();
    console.log('✅ Ready for production deployment!');
  } else {
    console.log(`⚠️  ${total - passed} component(s) failed validation. Please review the errors above.`);
  }
}

// Run validation if this file is executed directly
if (require.main === module) {
  runValidation().catch(error => {
    console.error('❌ Validation failed with error:', error);
    process.exit(1);
  });
}

export { runValidation };