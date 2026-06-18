import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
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

  constructor(
    private prisma: PrismaService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  async pushSync(userId: string, pushSyncDto: PushSyncDto): Promise<SyncResult<PushSyncData>> {
    try {
      const conflicts: any[] = [];
      const now = new Date();

      // Register/update device
      await this.prisma.device.upsert({
        where: { id: pushSyncDto.deviceId },
        update: { 
          lastSyncAt: now,
          userId: userId,
          ...(pushSyncDto.platform && { platform: pushSyncDto.platform }),
          ...(pushSyncDto.pushToken && { pushToken: pushSyncDto.pushToken }),
        },
        create: {
          id: pushSyncDto.deviceId,
          userId: userId,
          lastSyncAt: now,
          platform: pushSyncDto.platform,
          pushToken: pushSyncDto.pushToken,
        },
      });

      // Process lists with conflict resolution
      for (const listData of pushSyncDto.lists) {
        const existingList = await this.prisma.list.findUnique({
          where: { id: listData.id },
        });

        // SECURITY: reject cross-user overwrites
        if (existingList && existingList.userId !== userId) {
          this.logger.warn(`Push sync: userId ${userId} attempted to overwrite list ${listData.id} owned by ${existingList.userId}`);
          continue;
        }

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
            color: listData.color,
            emoji: listData.emoji,
            sortOrder: listData.sortOrder ?? 0,
            updatedAt: new Date(listData.updatedAt),
            isDeleted: listData.isDeleted,
          },
          create: {
            id: listData.id,
            userId: userId,
            name: listData.name,
            description: listData.description,
            color: listData.color,
            emoji: listData.emoji,
            sortOrder: listData.sortOrder ?? 0,
            createdAt: new Date(listData.createdAt),
            updatedAt: new Date(listData.updatedAt),
            isDeleted: listData.isDeleted,
          },
        });
        void this.notifySharedListMembers(listData.id, userId);
      }

      // Process tasks with conflict resolution
      for (const taskData of pushSyncDto.tasks) {
        const existingTask = await this.prisma.task.findUnique({
          where: { id: taskData.id },
          include: { list: { select: { userId: true } } },
        });

        // SECURITY: reject cross-user overwrites
        if (existingTask && existingTask.list.userId !== userId) {
          this.logger.warn(`Push sync: userId ${userId} attempted to overwrite task ${taskData.id} owned by ${existingTask.list.userId}`);
          continue;
        }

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
            parentId: taskData.parentId ?? null,
            sortOrder: taskData.sortOrder ?? 0,
            duration: taskData.duration ?? null,
            urls: taskData.urls ?? [],
            updatedAt: new Date(taskData.updatedAt),
            isDeleted: taskData.isDeleted,
          },
          create: {
            id: taskData.id,
            listId: taskData.listId,
            parentId: taskData.parentId,
            content: taskData.content,
            notes: taskData.notes,
            completed: taskData.completed,
            completedAt: taskData.completedAt ? new Date(taskData.completedAt) : null,
            dueDate: taskData.dueDate ? new Date(taskData.dueDate) : null,
            priority: taskData.priority,
            sortOrder: taskData.sortOrder ?? 0,
            duration: taskData.duration,
            urls: taskData.urls ?? [],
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
          include: { task: { include: { list: { select: { userId: true } } } } },
        });

        // SECURITY: reject cross-user overwrites
        if (existingReminder && existingReminder.task.list.userId !== userId) {
          this.logger.warn(`Push sync: userId ${userId} attempted to overwrite reminder ${reminderData.id} owned by ${existingReminder.task.list.userId}`);
          continue;
        }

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

  private async notifySharedListMembers(listId: string, excludeUserId: string): Promise<void> {
    const notifications = this.notificationsService;
    if (!notifications) {return;}
    try {
      const members = await this.prisma.sharedListMember.findMany({
        where: { listId, userId: { not: excludeUserId } },
        select: { userId: true },
      });
      await Promise.allSettled(
        members.map(m =>
          notifications.sendPush(m.userId, 'List updated', 'A shared list was updated.'),
        ),
      );
    } catch {
      // Never fail sync due to notification errors
    }
  }
}