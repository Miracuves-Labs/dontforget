import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PushSyncDto } from './dto/push-sync.dto';

export interface SyncResult<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface PullSyncData {
  lists: any[];
  tasks: any[];
  reminders: any[];
  lastSyncAt: string;
}

export interface PushSyncData {
  conflicts: any[];
  lastSyncAt: string;
}

@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);

  constructor(private prisma: PrismaService) {}

  async pushSync(userId: string, pushSyncDto: PushSyncDto): Promise<SyncResult<PushSyncData>> {
    try {
      const conflicts: any[] = [];
      const now = new Date();

      // Register/update device
      await this.prisma.device.upsert({
        where: { id: pushSyncDto.deviceId },
        update: { 
          lastSyncAt: now,
          userId: userId
        },
        create: {
          id: pushSyncDto.deviceId,
          userId: userId,
          lastSyncAt: now,
        },
      });

      // Process lists with conflict resolution
      for (const listData of pushSyncDto.lists) {
        const existingList = await this.prisma.list.findUnique({
          where: { id: listData.id },
        });

        if (existingList && existingList.updatedAt > new Date(listData.updatedAt)) {
          // Server version is newer - conflict
          conflicts.push({
            type: 'list',
            id: listData.id,
            clientVersion: listData,
            serverVersion: existingList,
          });
          continue;
        }

        // Apply client changes (last-write-wins)
        await this.prisma.list.upsert({
          where: { id: listData.id },
          update: {
            name: listData.name,
            description: listData.description,
            updatedAt: new Date(listData.updatedAt),
            isDeleted: listData.isDeleted,
          },
          create: {
            id: listData.id,
            userId: userId,
            name: listData.name,
            description: listData.description,
            createdAt: new Date(listData.createdAt),
            updatedAt: new Date(listData.updatedAt),
            isDeleted: listData.isDeleted,
          },
        });
      }

      // Process tasks with conflict resolution
      for (const taskData of pushSyncDto.tasks) {
        const existingTask = await this.prisma.task.findUnique({
          where: { id: taskData.id },
        });

        if (existingTask && existingTask.updatedAt > new Date(taskData.updatedAt)) {
          // Server version is newer - conflict
          conflicts.push({
            type: 'task',
            id: taskData.id,
            clientVersion: taskData,
            serverVersion: existingTask,
          });
          continue;
        }

        // Apply client changes (last-write-wins)
        await this.prisma.task.upsert({
          where: { id: taskData.id },
          update: {
            content: taskData.content,
            notes: taskData.notes,
            completed: taskData.completed,
            completedAt: taskData.completedAt ? new Date(taskData.completedAt) : null,
            dueDate: taskData.dueDate ? new Date(taskData.dueDate) : null,
            priority: taskData.priority,
            updatedAt: new Date(taskData.updatedAt),
            isDeleted: taskData.isDeleted,
          },
          create: {
            id: taskData.id,
            listId: taskData.listId,
            content: taskData.content,
            notes: taskData.notes,
            completed: taskData.completed,
            completedAt: taskData.completedAt ? new Date(taskData.completedAt) : null,
            dueDate: taskData.dueDate ? new Date(taskData.dueDate) : null,
            priority: taskData.priority,
            createdAt: new Date(taskData.createdAt),
            updatedAt: new Date(taskData.updatedAt),
            isDeleted: taskData.isDeleted,
          },
        });
      }

      // Process reminders with conflict resolution
      for (const reminderData of pushSyncDto.reminders) {
        const existingReminder = await this.prisma.reminder.findUnique({
          where: { id: reminderData.id },
        });

        if (existingReminder && existingReminder.updatedAt > new Date(reminderData.updatedAt)) {
          // Server version is newer - conflict
          conflicts.push({
            type: 'reminder',
            id: reminderData.id,
            clientVersion: reminderData,
            serverVersion: existingReminder,
          });
          continue;
        }

        // Apply client changes (last-write-wins)
        await this.prisma.reminder.upsert({
          where: { id: reminderData.id },
          update: {
            type: reminderData.type,
            scheduledAt: reminderData.scheduledAt ? new Date(reminderData.scheduledAt) : null,
            locationLatitude: reminderData.locationLatitude,
            locationLongitude: reminderData.locationLongitude,
            locationRadius: reminderData.locationRadius,
            locationName: reminderData.locationName,
            isActive: reminderData.isActive,
            updatedAt: new Date(reminderData.updatedAt),
            isDeleted: reminderData.isDeleted,
          },
          create: {
            id: reminderData.id,
            taskId: reminderData.taskId,
            type: reminderData.type,
            scheduledAt: reminderData.scheduledAt ? new Date(reminderData.scheduledAt) : null,
            locationLatitude: reminderData.locationLatitude,
            locationLongitude: reminderData.locationLongitude,
            locationRadius: reminderData.locationRadius,
            locationName: reminderData.locationName,
            isActive: reminderData.isActive,
            createdAt: new Date(reminderData.createdAt),
            updatedAt: new Date(reminderData.updatedAt),
            isDeleted: reminderData.isDeleted,
          },
        });
      }

      return {
        success: true,
        data: {
          conflicts,
          lastSyncAt: now.toISOString(),
        },
      };
    } catch (error) {
      this.logger.error('Push sync failed', error);
      return {
        success: false,
        error: 'Failed to push sync data',
      };
    }
  }

  async pullSync(userId: string, since?: Date): Promise<SyncResult<PullSyncData>> {
    try {
      const whereClause = since 
        ? { userId, updatedAt: { gt: since } }
        : { userId };

      const [lists, tasks, reminders] = await Promise.all([
        this.prisma.list.findMany({
          where: whereClause,
          orderBy: { updatedAt: 'asc' },
        }),
        this.prisma.task.findMany({
          where: {
            list: { userId },
            ...(since ? { updatedAt: { gt: since } } : {}),
          },
          orderBy: { updatedAt: 'asc' },
        }),
        this.prisma.reminder.findMany({
          where: {
            task: { list: { userId } },
            ...(since ? { updatedAt: { gt: since } } : {}),
          },
          orderBy: { updatedAt: 'asc' },
        }),
      ]);

      return {
        success: true,
        data: {
          lists,
          tasks,
          reminders,
          lastSyncAt: new Date().toISOString(),
        },
      };
    } catch (error) {
      this.logger.error('Pull sync failed', error);
      return {
        success: false,
        error: 'Failed to pull sync data',
      };
    }
  }
}