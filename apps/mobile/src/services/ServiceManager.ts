/**
 * ServiceManager - Centralized service initialization and coordination
 * 
 * This manages the creation and lifecycle of all services in the app,
 * ensuring proper initialization order and dependency injection.
 * It provides a singleton pattern for accessing services throughout the app.
 */

import { TaskRepo } from '../data/repos/TaskRepo';
import { ReminderRepo } from '../data/repos/ReminderRepo';
import { ListRepo } from '../data/repos/ListRepo';
import { SchedulingEngine } from './SchedulingEngine';
import { NotificationService } from './NotificationService';
import { NotificationSchedulingService } from './NotificationSchedulingService';
import { TaskCreationService } from './TaskCreationService';

export interface ServiceManagerOptions {
  timezone?: string;
}

export class ServiceManager {
  private static instance: ServiceManager | null = null;
  
  private taskRepo: TaskRepo;
  private reminderRepo: ReminderRepo;
  private listRepo: ListRepo;
  private schedulingEngine: SchedulingEngine;
  private notificationService: NotificationService;
  private notificationSchedulingService: NotificationSchedulingService;
  private taskCreationService: TaskCreationService;
  private initialized = false;

  private constructor(options: ServiceManagerOptions = {}) {
    const timezone = options.timezone || 'UTC';
    
    // Initialize repositories
    this.taskRepo = new TaskRepo();
    this.reminderRepo = new ReminderRepo();
    this.listRepo = new ListRepo();
    
    // Initialize scheduling engine
    this.schedulingEngine = new SchedulingEngine(this.reminderRepo, timezone);
    
    // Initialize notification service
    this.notificationService = NotificationService.getInstance();
    
    // Initialize notification scheduling service
    this.notificationSchedulingService = new NotificationSchedulingService(
      this.notificationService,
      this.schedulingEngine,
      this.reminderRepo,
      this.taskRepo,
      timezone
    );
    
    // Initialize task creation service
    this.taskCreationService = new TaskCreationService(
      this.taskRepo,
      this.reminderRepo,
      this.listRepo,
      this.schedulingEngine,
      this.notificationSchedulingService
    );
  }

  /**
   * Get the singleton instance of ServiceManager
   */
  public static getInstance(options?: ServiceManagerOptions): ServiceManager {
    if (!ServiceManager.instance) {
      ServiceManager.instance = new ServiceManager(options);
    }
    return ServiceManager.instance;
  }

  /**
   * Initialize all services - call this at app startup
   */
  public async initialize(options?: ServiceManagerOptions): Promise<{ success: boolean; error?: string }> {
    if (this.initialized) {
      return { success: true };
    }

    try {
      console.log('🔧 Initializing services...');
      
      // Initialize notification service first
      const notificationResult = await this.notificationService.initialize();
      if (!notificationResult.success) {
        console.warn('⚠️ Notification service initialization failed, continuing without notifications:', notificationResult.error?.message);
      }

      // Initialize notification scheduling
      if (notificationResult.success) {
        const schedulingOptions = {
          ...(options?.timezone && { timezone: options.timezone }),
        };
        const schedulingResult = await this.notificationSchedulingService.initialize(schedulingOptions);
        
        if (schedulingResult.errors.length > 0) {
          console.warn('⚠️ Notification scheduling initialization had errors:', schedulingResult.errors);
        } else {
          console.log(`🔔 Notification scheduling initialized: ${schedulingResult.scheduled} notifications scheduled`);
        }
      }

      this.initialized = true;
      console.log('✅ Services initialized successfully');
      return { success: true };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('❌ Failed to initialize services:', errorMessage);
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Update timezone for all services
   */
  public async setTimezone(timezone: string): Promise<void> {
    this.schedulingEngine.setTimezone(timezone);
    this.notificationSchedulingService.setTimezone(timezone);
    
    // Reschedule all notifications with new timezone
    if (this.initialized) {
      const result = await this.notificationSchedulingService.initialize({ timezone });
      if (result.errors.length > 0) {
        console.warn('⚠️ Timezone change caused scheduling errors:', result.errors);
      }
    }
  }

  // Getter methods for accessing services
  public getTaskRepo(): TaskRepo {
    return this.taskRepo;
  }

  public getReminderRepo(): ReminderRepo {
    return this.reminderRepo;
  }

  public getListRepo(): ListRepo {
    return this.listRepo;
  }

  public getSchedulingEngine(): SchedulingEngine {
    return this.schedulingEngine;
  }

  public getNotificationService(): NotificationService {
    return this.notificationService;
  }

  public getNotificationSchedulingService(): NotificationSchedulingService {
    return this.notificationSchedulingService;
  }

  public getTaskCreationService(): TaskCreationService {
    return this.taskCreationService;
  }

  /**
   * Get initialization status
   */
  public isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * Reset the singleton instance (for testing purposes)
   */
  public static reset(): void {
    ServiceManager.instance = null;
  }
}