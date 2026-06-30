import type { 
  ISODateTime, 
  Task, 
  Reminder, 
  List, 
  Result, 
  CreateTask, 
  CreateReminder, 
  CreateList,
  ULID
} from '@dontforget/shared';
import { TaskRepo } from '../data/repos/TaskRepo';
import { ReminderRepo } from '../data/repos/ReminderRepo';
import { ListRepo } from '../data/repos/ListRepo';
import { NaturalLanguageParser, type ParsedTask } from './NaturalLanguageParser';
import { SchedulingEngine } from './SchedulingEngine';
import { NotificationSchedulingService } from './NotificationSchedulingService';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

// Initialize dayjs plugins
dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * Task creation options
 */
export interface TaskCreationOptions {
  timezone: string;
  defaultListId?: string;
  currentTime?: ISODateTime;
  userId: ULID;
}

/**
 * Task creation result
 */
export interface TaskCreationResult {
  success: boolean;
  task?: Task;
  reminder?: Reminder | undefined;
  taskConfidence?: {
    confidenceScore: number;
    confidenceFlags: {
      needsConfirmation: boolean;
      isAmbiguousTime: boolean;
      isIncomplete: boolean;
    };
  };
  reminderConfidence?: {
    confidenceScore: number;
    confidenceFlags: {
      needsConfirmation: boolean;
      isAmbiguousTime: boolean;
      isIncomplete: boolean;
    };
  };
  parsedData?: ParsedTask;
  error?: string;
}

/**
 * Service that orchestrates natural language parsing with task and reminder creation
 * Handles the complete 2-tap flow: parse → create → schedule
 */
export class TaskCreationService {
  private taskRepo: TaskRepo;
  private reminderRepo: ReminderRepo;
  private listRepo: ListRepo;
  private schedulingEngine: SchedulingEngine;
  private notificationSchedulingService: NotificationSchedulingService | undefined;

  constructor(
    taskRepo: TaskRepo,
    reminderRepo: ReminderRepo,
    listRepo: ListRepo,
    schedulingEngine: SchedulingEngine,
    notificationSchedulingService?: NotificationSchedulingService
  ) {
    this.taskRepo = taskRepo;
    this.reminderRepo = reminderRepo;
    this.listRepo = listRepo;
    this.schedulingEngine = schedulingEngine;
    this.notificationSchedulingService = notificationSchedulingService;
  }

  /**
   * Create task and reminder from natural language input
   * This is the main 2-tap entry point
   */
  async createFromNaturalLanguage(
    input: string,
    options: TaskCreationOptions
  ): Promise<TaskCreationResult> {
    try {
      // Step 1: Parse the natural language input
      const parsedData = this.createParser(options.timezone).parse(input, options.currentTime);

      // Step 2: Get or create the default list
      const listResult = await this.getDefaultList(options.defaultListId, options.userId);
      if (!listResult.success) {
        return {
          success: false,
          error: `Failed to get list: ${listResult.error.message}`,
          parsedData,
        } as TaskCreationResult;
      }

      const targetList = listResult.data;

      // Step 3: Create the task
      const taskResult = await this.createTask(parsedData, targetList.id, options.userId);
      if (!taskResult.success) {
        return {
          success: false,
          error: `Failed to create task: ${taskResult.error.message}`,
          parsedData,
        };
      }

      const task = taskResult.data;

      // Step 4: Create reminder if needed
      let reminder: Reminder | undefined;
      if (parsedData.datetime) {
        const reminderResult = await this.createReminder(
          parsedData,
          task.id,
          options.timezone
        );
        if (reminderResult.success) {
          reminder = reminderResult.data;
          
          // Schedule notification for the reminder
          if (this.notificationSchedulingService && reminder) {
            try {
              await this.notificationSchedulingService.onReminderCreated(reminder, {
                timezone: options.timezone,
              });
            } catch (error) {
              console.warn('Failed to schedule notification for new reminder:', error);
            }
          }
        } else {
          // Task was created but reminder failed - log warning but don't fail
          console.warn('Task created but reminder failed:', reminderResult.error.message);
        }
      }

      return { 
        success: true, 
        task, 
        reminder, 
        taskConfidence: {
          confidenceScore: parsedData.confidenceScore,
          confidenceFlags: parsedData.confidenceFlags,
        },
        reminderConfidence: reminder ? {
          confidenceScore: parsedData.confidenceScore,
          confidenceFlags: parsedData.confidenceFlags,
        } : undefined,
        parsedData,
      };
    } catch (error) {
      return {
        success: false,
        error: `Unexpected error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Parse input without creating anything (for preview/validation)
   */
  parseInput(input: string, timezone: string): ParsedTask {
    return this.createParser(timezone).parse(input);
  }

  /**
   * Preview what would be created from input
   */
  async previewCreation(
    input: string,
    timezone: string
  ): Promise<{
    success: boolean;
    preview?: {
      task: {
        title: string;
        priority: number;
        dueDate?: ISODateTime;
        confidenceScore: number;
        confidenceFlags: {
          needsConfirmation: boolean;
          isAmbiguousTime: boolean;
          isIncomplete: boolean;
        };
      };
      reminder?: {
        whenTs: ISODateTime;
        repeatRule?: string;
        nextOccurrences: ISODateTime[];
        confidenceScore: number;
        confidenceFlags: {
          needsConfirmation: boolean;
          isAmbiguousTime: boolean;
          isIncomplete: boolean;
        };
      };
    };
    error?: string;
  }> {
    try {
      const parsedData = this.createParser(timezone).parse(input);

      const preview: {
        task: {
          title: string;
          priority: number;
          dueDate?: ISODateTime;
          confidenceScore: number;
          confidenceFlags: {
            needsConfirmation: boolean;
            isAmbiguousTime: boolean;
            isIncomplete: boolean;
          };
        };
        reminder?: {
          whenTs: ISODateTime;
          repeatRule?: string;
          nextOccurrences: ISODateTime[];
          confidenceScore: number;
          confidenceFlags: {
            needsConfirmation: boolean;
            isAmbiguousTime: boolean;
            isIncomplete: boolean;
          };
        };
      } = {
        task: {
          title: parsedData.title,
          priority: parsedData.priority,
          ...(parsedData.datetime && { dueDate: parsedData.datetime }),
          confidenceScore: parsedData.confidenceScore,
          confidenceFlags: parsedData.confidenceFlags,
        }
      };

      if (parsedData.datetime && parsedData.recurrenceRule) {
        const nextOccurrences = SchedulingEngine.previewOccurrences(
          parsedData.datetime,
          parsedData.recurrenceRule,
          timezone,
          5
        );

        preview.reminder = {
          whenTs: parsedData.datetime,
          repeatRule: parsedData.recurrenceRule,
          nextOccurrences,
          confidenceScore: parsedData.confidenceScore,
          confidenceFlags: parsedData.confidenceFlags,
        };
      } else if (parsedData.datetime) {
        preview.reminder = {
          whenTs: parsedData.datetime,
          nextOccurrences: [parsedData.datetime],
          confidenceScore: parsedData.confidenceScore,
          confidenceFlags: parsedData.confidenceFlags,
        };
      }

      return {
        success: true,
        preview,
      };
    } catch (error) {
      return {
        success: false,
        error: `Preview error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Get or create the default list
   */
  private async getDefaultList(
    defaultListId: string | undefined,
    userId: ULID
  ): Promise<Result<List, Error>> {
    if (defaultListId) {
      const defaultListResult = await this.listRepo.findById(defaultListId);
      if (defaultListResult.success) {
        return defaultListResult;
      }
    }
    
    // Get first available list for the user
    const allListsResult = await this.listRepo.findAll(userId);
    if (allListsResult.success && allListsResult.data.length > 0) {
      // Find a list for this user
      const userList = allListsResult.data.find(list => list.userId === userId);
      if (userList) {
        return { success: true, data: userList };
      }
    }

    // Create new default list
    const newList: CreateList = {
      userId,
      name: 'Tasks',
      sortOrder: 0,
    };

    return this.listRepo.create(newList);
  }

  private createParser(timezone: string): NaturalLanguageParser {
    return new NaturalLanguageParser(timezone);
  }

  /**
   * Create a task from parsed data
   */
  private async createTask(
    parsedData: ParsedTask,
    listId: ULID,
    userId: ULID
  ): Promise<Result<Task, Error>> {
    const newTask: CreateTask = {
      userId,
      listId,
      title: parsedData.title,
      notes: undefined,
      status: 'pending',
      priority: parsedData.priority,
    };

    return this.taskRepo.create(newTask);
  }

  /**
   * Create a reminder from parsed data
   */
  private async createReminder(
    parsedData: ParsedTask,
    taskId: ULID,
    timezone: string
  ): Promise<Result<Reminder, Error>> {
    if (!parsedData.datetime) {
      return {
        success: false,
        error: new Error('No date/time specified for reminder'),
      };
    }

    const newReminder: CreateReminder = {
      taskId,
      type: 'time',
      whenTs: parsedData.datetime,
      repeatRule: parsedData.recurrenceRule,
      nextFireTs: parsedData.datetime, // Will be recalculated by scheduling engine
    };

    const createResult = await this.reminderRepo.create(newReminder);
    
    if (createResult.success) {
      // Recalculate nextFireTs using scheduling engine
      await this.schedulingEngine.recalculateAll({ timezone });
    }

    return createResult;
  }
}