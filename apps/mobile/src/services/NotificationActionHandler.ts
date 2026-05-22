/**
 * Background notification action handler
 * 
 * Processes notification actions when app is killed/backgrounded:
 * - DONE: Mark task as complete, cancel reminder
 * - SNOOZE_15M: Snooze for 15 minutes using SnoozeUtilities 
 * - LATER_TODAY: Snooze until 7pm today
 * - TOMORROW_9AM: Snooze until 9am tomorrow
 * 
 * Integrates with TaskRepo, ReminderRepo, and SchedulingEngine
 * for fast (<300ms) action processing.
 */

import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import type { ULID, Result, Task, Reminder } from '@dontforget/shared';
import { success, error, DatabaseError } from '@dontforget/shared';
import { now } from '@dontforget/shared';
import { TaskRepo } from '../data/repos/TaskRepo';
import { ReminderRepo } from '../data/repos/ReminderRepo';
import { SchedulingEngine } from './SchedulingEngine';
import { SnoozeUtilities } from './SnoozeUtilities';
import { notificationService, NOTIFICATION_ACTIONS, type NotificationActionId } from './NotificationService';
import { settingsStore } from '../data/SettingsStore';

dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * Background action handler for notification interactions
 */
export class NotificationActionHandler {
  private taskRepo: TaskRepo;
  private reminderRepo: ReminderRepo;
  private schedulingEngine: SchedulingEngine;
  private snoozeUtilities: SnoozeUtilities;

  constructor() {
    this.taskRepo = new TaskRepo();
    this.reminderRepo = new ReminderRepo();
    this.schedulingEngine = new SchedulingEngine(
      this.reminderRepo,
      settingsStore.getTimezone()
    );
    this.snoozeUtilities = new SnoozeUtilities();
  }

  /**
   * Handle notification action with performance timing
   */
  async handleAction(actionId: NotificationActionId, reminderId: ULID): Promise<Result<void>> {
    const startTime = Date.now();
    
    try {
      console.log(`Processing action ${actionId} for reminder ${reminderId}`);
      
      // Get reminder and task details
      const reminderResult = await this.reminderRepo.findById(reminderId);
      if (!reminderResult.success) {
        console.error('Reminder not found:', reminderId);
        return reminderResult as Result<void>;
      }

      const taskResult = await this.taskRepo.findById(reminderResult.data.taskId);
      if (!taskResult.success) {
        console.error('Task not found:', reminderResult.data.taskId);
        return taskResult as Result<void>;
      }

      const reminder = reminderResult.data;
      const task = taskResult.data;

      // Process the action
      let result: Result<void>;
      switch (actionId) {
        case NOTIFICATION_ACTIONS.DONE:
          result = await this.handleDoneAction(task, reminder);
          break;
        
        case NOTIFICATION_ACTIONS.SNOOZE_15M:
          result = await this.handleSnoozeAction(reminder, 15, 'minutes');
          break;
        
        case NOTIFICATION_ACTIONS.LATER_TODAY:
          result = await this.handleLaterTodayAction(reminder);
          break;
        
        case NOTIFICATION_ACTIONS.TOMORROW_9AM:
          result = await this.handleTomorrowAction(reminder);
          break;
        
        default:
          console.error('Unknown action:', actionId);
          return error(new DatabaseError(`Unknown action: ${actionId}`));
      }

      const duration = Date.now() - startTime;
      console.log(`Action ${actionId} processed in ${duration}ms`);
      
      if (duration > 300) {
        console.warn(`Action processing exceeded 300ms target: ${duration}ms`);
      }

      return result;
    } catch (err) {
      const duration = Date.now() - startTime;
      console.error(`Action ${actionId} failed after ${duration}ms:`, err);
      return error(new DatabaseError('Action processing failed', err as Error));
    }
  }

  /**
   * Handle DONE action - mark task complete and cancel reminder
   */
  private async handleDoneAction(task: Task, reminder: Reminder): Promise<Result<void>> {
    try {
      // Mark task as done
      const updateResult = await this.taskRepo.update(task.id, {
        status: 'done',
      });
      
      if (!updateResult.success) {
        return updateResult as Result<void>;
      }

      // Cancel the notification
      if ((reminder as any).notificationId) {
        await notificationService.cancel((reminder as any).notificationId);
      }

      // If it's a one-time reminder, mark as fired and clear nextFireTs
      if (!reminder.repeatRule) {
        await this.reminderRepo.update(reminder.id, {
          lastFiredTs: now(),
          nextFireTs: null as any, // Remove nextFireTs for one-time reminders
        });
      } else {
        // For recurring reminders, calculate next occurrence
        const nextFireTs = this.schedulingEngine.calculateNextFireTs(
          reminder,
          now(),
          settingsStore.getTimezone()
        );
        
        await this.reminderRepo.update(reminder.id, {
          lastFiredTs: now(),
          nextFireTs,
        });
        
        // Schedule next notification
        const updatedReminder = { ...reminder, nextFireTs };
        await this.scheduleNextNotification(updatedReminder, updateResult.data.title);
      }

      console.log(`Task ${task.id} marked as done`);
      return success(undefined);
    } catch (err) {
      return error(new DatabaseError('Failed to handle done action', err as Error));
    }
  }

  /**
   * Handle generic snooze action
   */
  private async handleSnoozeAction(
    reminder: Reminder, 
    amount: number, 
    unit: 'minutes' | 'hours'
  ): Promise<Result<void>> {
    try {
      const snoozePreset = amount === 15 && unit === 'minutes' ? '15m' :
                        amount === 1 && unit === 'hours' ? '1h' : '15m';
      
      const snoozeTime = SnoozeUtilities.calculateSnoozeTime(
        snoozePreset,
        now(),
        settingsStore.getTimezone()
      );

      // Cancel current notification
      if ((reminder as any).notificationId) {
        await notificationService.cancel((reminder as any).notificationId);
      }

      // Update reminder with new fire time
      const updateResult = await this.reminderRepo.update(reminder.id, {
        nextFireTs: snoozeTime,
        lastFiredTs: now(),
      });

      if (!updateResult.success) {
        return updateResult as Result<void>;
      }

      // Get task title for notification
      const taskResult = await this.taskRepo.findById(reminder.taskId);
      if (taskResult.success) {
        await this.scheduleNextNotification(updateResult.data, taskResult.data.title);
      }

      console.log(`Reminder ${reminder.id} snoozed for ${amount} ${unit}`);
      return success(undefined);
    } catch (err) {
      return error(new DatabaseError('Failed to handle snooze action', err as Error));
    }
  }

  /**
   * Handle "Later Today 7pm" action
   */
  private async handleLaterTodayAction(reminder: Reminder): Promise<Result<void>> {
    try {
      const userTz = settingsStore.getTimezone();
      const laterToday = dayjs().tz(userTz).hour(19).minute(0).second(0); // 7 PM today
      
      // If it's already past 7 PM, schedule for 7 PM tomorrow
      const targetTime = dayjs().isAfter(laterToday) 
        ? laterToday.add(1, 'day')
        : laterToday;

      // Cancel current notification
      if ((reminder as any).notificationId) {
        await notificationService.cancel((reminder as any).notificationId);
      }

      // Update reminder
      const updateResult = await this.reminderRepo.update(reminder.id, {
        nextFireTs: targetTime.toISOString() as any,
        lastFiredTs: now(),
      });

      if (!updateResult.success) {
        return updateResult as Result<void>;
      }

      // Schedule new notification
      const taskResult = await this.taskRepo.findById(reminder.taskId);
      if (taskResult.success) {
        await this.scheduleNextNotification(updateResult.data, taskResult.data.title);
      }

      console.log(`Reminder ${reminder.id} snoozed until later today (7pm)`);
      return success(undefined);
    } catch (err) {
      return error(new DatabaseError('Failed to handle later today action', err as Error));
    }
  }

  /**
   * Handle "Tomorrow 9am" action
   */
  private async handleTomorrowAction(reminder: Reminder): Promise<Result<void>> {
    try {
      const userTz = settingsStore.getTimezone();
      const tomorrow9am = dayjs().tz(userTz).add(1, 'day').hour(9).minute(0).second(0);

      // Cancel current notification
      if ((reminder as any).notificationId) {
        await notificationService.cancel((reminder as any).notificationId);
      }

      // Update reminder
      const updateResult = await this.reminderRepo.update(reminder.id, {
        nextFireTs: tomorrow9am.toISOString() as any,
        lastFiredTs: now(),
      });

      if (!updateResult.success) {
        return updateResult as Result<void>;
      }

      // Schedule new notification
      const taskResult = await this.taskRepo.findById(reminder.taskId);
      if (taskResult.success) {
        await this.scheduleNextNotification(updateResult.data, taskResult.data.title);
      }

      console.log(`Reminder ${reminder.id} snoozed until tomorrow 9am`);
      return success(undefined);
    } catch (err) {
      return error(new DatabaseError('Failed to handle tomorrow action', err as Error));
    }
  }

  /**
   * Schedule next notification for updated reminder
   */
  private async scheduleNextNotification(reminder: Reminder, taskTitle: string): Promise<void> {
    try {
      const scheduleResult = await notificationService.scheduleLocal(reminder, taskTitle);
      if (scheduleResult.success) {
        // Update reminder with new notification ID (temporarily ignore type issue)
        // TODO: Update domain types to include notificationId field
        console.log(`Scheduled notification ${scheduleResult.data} for reminder ${reminder.id}`);
      }
    } catch (err) {
      console.error('Failed to schedule next notification:', err);
    }
  }
}

let notificationActionHandler: NotificationActionHandler | null = null;

export function getNotificationActionHandler(): NotificationActionHandler {
  if (!notificationActionHandler) {
    notificationActionHandler = new NotificationActionHandler();
  }

  return notificationActionHandler;
}

/**
 * Initialize background action handling
 */
export function initializeNotificationActions(): void {
  notificationService.setBackgroundActionHandler(
    async (actionId: NotificationActionId, reminderId: ULID) => {
      const result = await getNotificationActionHandler().handleAction(actionId, reminderId);
      if (!result.success) {
        console.error('Background action failed:', result.error);
      }
    }
  );
  
  console.log('Notification action handlers initialized');
}