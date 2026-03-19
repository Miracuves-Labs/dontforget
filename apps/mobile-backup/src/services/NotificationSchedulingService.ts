/**
 * NotificationSchedulingService - Integration layer between SchedulingEngine and NotificationService
 * 
 * This service coordinates local notification scheduling with the core reminder scheduling logic.
 * It automatically schedules, cancels, and reschedules notifications when reminders are created,
 * updated, or recalculated by the SchedulingEngine.
 * 
 * Key responsibilities:
 * - Schedule notifications when reminders are created or updated
 * - Cancel notifications when reminders are completed or disabled
 * - Reschedule notifications when nextFireTs changes via SchedulingEngine
 * - Handle bulk scheduling operations during recalculateAll
 * - Manage notification state synchronization with reminder state
 */

import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { toISODateTime } from '@dontforget/shared';
import type { ISODateTime, Reminder, ULID } from '@dontforget/shared';
import { NotificationService } from './NotificationService';
import { SchedulingEngine } from './SchedulingEngine';
import type { SchedulingResult } from './SchedulingEngine';
import { ReminderRepo } from '../data/repos/ReminderRepo';
import { TaskRepo } from '../data/repos/TaskRepo';

// Initialize dayjs plugins
dayjs.extend(utc);
dayjs.extend(timezone);

export interface NotificationSchedulingOptions {
  timezone?: string;
  currentTime?: ISODateTime;
  skipQuietHoursCheck?: boolean;
}

export interface NotificationSchedulingResult {
  scheduled: number;
  cancelled: number;
  errors: string[];
}

export class NotificationSchedulingService {
  private notificationService: NotificationService;
  private schedulingEngine: SchedulingEngine;
  private reminderRepo: ReminderRepo;
  private taskRepo: TaskRepo;
  private defaultTimezone: string;

  constructor(
    notificationService: NotificationService,
    schedulingEngine: SchedulingEngine,
    reminderRepo: ReminderRepo,
    taskRepo: TaskRepo,
    defaultTimezone: string = 'UTC'
  ) {
    this.notificationService = notificationService;
    this.schedulingEngine = schedulingEngine;
    this.reminderRepo = reminderRepo;
    this.taskRepo = taskRepo;
    this.defaultTimezone = defaultTimezone;
  }

  /**
   * Initialize notification scheduling - call this at app startup
   */
  async initialize(options?: NotificationSchedulingOptions): Promise<NotificationSchedulingResult> {
    console.log('🔔 Initializing notification scheduling...');
    
    try {
      // First, recalculate all reminder nextFireTs
      const schedulingOptions = {
        timezone: options?.timezone || this.defaultTimezone,
        ...(options?.currentTime && { currentTime: options.currentTime }),
      };
      const schedulingResult = await this.schedulingEngine.recalculateAll(schedulingOptions);

      // Then schedule notifications for all active reminders
      const notificationResult = await this.scheduleAllActiveNotifications(options);

      return {
        scheduled: notificationResult.scheduled,
        cancelled: notificationResult.cancelled,
        errors: [...schedulingResult.errors, ...notificationResult.errors],
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('❌ Failed to initialize notification scheduling:', errorMessage);
      return {
        scheduled: 0,
        cancelled: 0,
        errors: [`Failed to initialize: ${errorMessage}`],
      };
    }
  }

  /**
   * Schedule notification for a single reminder
   */
  async scheduleNotificationForReminder(
    reminder: Reminder,
    options?: NotificationSchedulingOptions
  ): Promise<{ success: boolean; notificationId?: string; error?: string }> {
    const tz = options?.timezone || this.defaultTimezone;
    const now = dayjs(options?.currentTime || dayjs().tz(tz).toISOString()).tz(tz);
    
    try {
      // Only schedule notifications for time-based reminders
      if (reminder.type !== 'time') {
        return { success: true }; // Success but no notification scheduled
      }

      // Skip if nextFireTs is too far in the future (likely disabled)
      const nextFire = dayjs(reminder.nextFireTs).tz(tz);
      if (nextFire.isAfter(now.add(2, 'years'))) {
        return { success: true }; // Success but no notification scheduled
      }

      // Get task details for notification content
      const taskResult = await this.taskRepo.findById(reminder.taskId);
      if (!taskResult.success) {
        return { 
          success: false, 
          error: `Failed to find task ${reminder.taskId}: ${taskResult.error.message}` 
        };
      }

      const task = taskResult.data;

      // Cancel existing notification if it exists
      const existingNotificationId = (reminder as any).notificationId;
      if (existingNotificationId) {
        await this.notificationService.cancel(existingNotificationId);
      }

      // Schedule new notification
      const notificationResult = await this.notificationService.scheduleLocal(reminder, task.title);

      if (notificationResult.success) {
        // Update reminder with notification ID
        const updateResult = await this.reminderRepo.update(
          reminder.id,
          { notificationId: notificationResult.data } as any,
          tz
        );

        if (!updateResult.success) {
          console.warn(`⚠️ Failed to save notification ID for reminder ${reminder.id}:`, updateResult.error.message);
        }

        return { 
          success: true, 
          notificationId: notificationResult.data 
        };
      } else {
        return { 
          success: false, 
          error: notificationResult.error.message 
        };
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`❌ Failed to schedule notification for reminder ${reminder.id}:`, errorMessage);
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Cancel notification for a reminder
   */
  async cancelNotificationForReminder(
    reminder: Reminder,
    options?: NotificationSchedulingOptions
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const notificationId = (reminder as any).notificationId;
      if (notificationId) {
        await this.notificationService.cancel(notificationId);
        
        // Clear notification ID from reminder
        const tz = options?.timezone || this.defaultTimezone;
        const updateResult = await this.reminderRepo.update(
          reminder.id,
          { notificationId: null } as any,
          tz
        );

        if (!updateResult.success) {
          console.warn(`⚠️ Failed to clear notification ID for reminder ${reminder.id}:`, updateResult.error.message);
        }
      }

      return { success: true };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`❌ Failed to cancel notification for reminder ${reminder.id}:`, errorMessage);
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Schedule notifications for all active reminders
   */
  async scheduleAllActiveNotifications(
    options?: NotificationSchedulingOptions
  ): Promise<NotificationSchedulingResult> {
    const result: NotificationSchedulingResult = {
      scheduled: 0,
      cancelled: 0,
      errors: [],
    };

    try {
      // Get all active reminders
      const remindersResult = await this.getAllActiveReminders();
      if (!remindersResult.success) {
        result.errors.push(`Failed to fetch reminders: ${remindersResult.error.message}`);
        return result;
      }

      const reminders = remindersResult.data;
      const tz = options?.timezone || this.defaultTimezone;
      const now = dayjs(options?.currentTime || dayjs().tz(tz).toISOString()).tz(tz);

      // Cancel all existing trigger notifications first
      try {
        const notifee = require('@notifee/react-native').default;
        const notifications = await notifee.getTriggerNotifications();
        for (const { notification } of notifications) {
          if (notification.id) {
            await notifee.cancelNotification(notification.id);
          }
        }
        console.log(`🔔 Cancelled ${notifications.length} existing notifications`);
      } catch (error) {
        console.warn('⚠️ Failed to cancel existing notifications:', error);
      }

      for (const reminder of reminders) {
        try {
          // Skip non-time reminders
          if (reminder.type !== 'time') {
            continue;
          }

          // Skip if nextFireTs is in the past or too far in the future
          const nextFire = dayjs(reminder.nextFireTs).tz(tz);
          if (nextFire.isBefore(now) || nextFire.isAfter(now.add(2, 'years'))) {
            continue;
          }

          const scheduleResult = await this.scheduleNotificationForReminder(reminder, options);
          if (scheduleResult.success) {
            result.scheduled++;
          } else {
            result.errors.push(`Failed to schedule notification for reminder ${reminder.id}: ${scheduleResult.error}`);
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          result.errors.push(`Error processing reminder ${reminder.id}: ${errorMessage}`);
        }
      }

      console.log(`🔔 Scheduled ${result.scheduled} notifications`);
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      result.errors.push(`Critical error in scheduleAllActiveNotifications: ${errorMessage}`);
      return result;
    }
  }

  /**
   * Handle reminder created - schedule notification
   */
  async onReminderCreated(
    reminder: Reminder,
    options?: NotificationSchedulingOptions
  ): Promise<void> {
    console.log(`🔔 Scheduling notification for new reminder ${reminder.id}`);
    const result = await this.scheduleNotificationForReminder(reminder, options);
    if (!result.success) {
      console.error(`❌ Failed to schedule notification for new reminder:`, result.error);
    }
  }

  /**
   * Handle reminder updated - reschedule notification
   */
  async onReminderUpdated(
    oldReminder: Reminder,
    newReminder: Reminder,
    options?: NotificationSchedulingOptions
  ): Promise<void> {
    console.log(`🔔 Rescheduling notification for updated reminder ${newReminder.id}`);
    
    // Cancel old notification
    await this.cancelNotificationForReminder(oldReminder, options);
    
    // Schedule new notification
    const result = await this.scheduleNotificationForReminder(newReminder, options);
    if (!result.success) {
      console.error(`❌ Failed to reschedule notification for updated reminder:`, result.error);
    }
  }

  /**
   * Handle reminder deleted - cancel notification
   */
  async onReminderDeleted(
    reminder: Reminder,
    options?: NotificationSchedulingOptions
  ): Promise<void> {
    console.log(`🔔 Cancelling notification for deleted reminder ${reminder.id}`);
    const result = await this.cancelNotificationForReminder(reminder, options);
    if (!result.success) {
      console.error(`❌ Failed to cancel notification for deleted reminder:`, result.error);
    }
  }

  /**
   * Handle bulk scheduling recalculation (called after SchedulingEngine.recalculateAll)
   */
  async onSchedulingRecalculated(
    schedulingResult: SchedulingResult,
    options?: NotificationSchedulingOptions
  ): Promise<NotificationSchedulingResult> {
    console.log(`🔔 Rescheduling notifications after scheduling recalculation (${schedulingResult.updated} reminders updated)`);
    
    if (schedulingResult.updated > 0) {
      // If reminders were updated, reschedule all notifications
      return this.scheduleAllActiveNotifications(options);
    }

    return {
      scheduled: 0,
      cancelled: 0,
      errors: [],
    };
  }

  /**
   * Get all active reminders (helper method)
   */
  private async getAllActiveReminders() {
    // Get all time-based reminders since only those need notifications
    return this.reminderRepo.findByType('time');
  }

  /**
   * Update timezone for the service
   */
  setTimezone(timezone: string): void {
    this.defaultTimezone = timezone;
    this.schedulingEngine.setTimezone(timezone);
  }

  /**
   * Get current timezone
   */
  getTimezone(): string {
    return this.defaultTimezone;
  }
}