import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

export interface CreateTaskDto {
  listId: string;
  parentId?: string;
  content: string;
  notes?: string;
  priority?: number;
  duration?: number;
  sortOrder?: number;
  dueDate?: string;
}

export interface UpdateTaskDto {
  content?: string;
  notes?: string;
  priority?: number;
  duration?: number;
  completed?: boolean;
  sortOrder?: number;
  dueDate?: string | null;
}

export interface ReorderItem {
  id: string;
  sortOrder: number;
}

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  constructor(
    private prisma: PrismaService,
    @Optional() private readonly realtimeGateway?: RealtimeGateway,
  ) {}

  async findAll(userId: string, listId?: string) {
    const tasks = await this.prisma.task.findMany({
      where: {
        list: { userId },
        ...(listId ? { listId } : {}),
        isDeleted: false,
      },
      orderBy: { sortOrder: 'asc' },
      include: {
        tags: { include: { tag: true } },
      },
    });
    return tasks.map((t) => ({
      ...t,
      tags: t.tags.map((tt) => tt.tag),
    }));
  }

  async create(userId: string, dto: CreateTaskDto) {
    // Verify the list belongs to this user
    const list = await this.prisma.list.findUnique({
      where: { id: dto.listId },
    });
    if (!list) {
      throw new NotFoundException(`List ${dto.listId} not found`);
    }
    if (list.userId !== userId) {
      throw new ForbiddenException('You do not own this list');
    }

    // Verify parentId task belongs to the same list (if provided)
    if (dto.parentId) {
      const parent = await this.prisma.task.findUnique({
        where: { id: dto.parentId },
      });
      if (!parent || parent.listId !== dto.listId || parent.isDeleted) {
        throw new BadRequestException('Invalid parentId: parent task not found in this list');
      }
    }

    const task = await this.prisma.task.create({
      data: {
        listId: dto.listId,
        parentId: dto.parentId ?? null,
        content: dto.content,
        notes: dto.notes ?? null,
        priority: dto.priority ?? 1,
        duration: dto.duration ?? null,
        sortOrder: dto.sortOrder ?? 0,
        completed: false,
        isDeleted: false,
        urls: [],
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      },
    });

    this.realtimeGateway?.broadcastToUser(userId, 'task:created', task);
    return { ...task, tags: [] };
  }

  async update(userId: string, id: string, dto: UpdateTaskDto) {
    const task = await this.prisma.task.findUnique({
      where: { id },
      include: { list: true },
    });

    if (!task || task.isDeleted) {
      throw new NotFoundException(`Task ${id} not found`);
    }
    if (task.list.userId !== userId) {
      throw new ForbiddenException('You do not own this task');
    }

    const updated = await this.prisma.task.update({
      where: { id },
      data: {
        ...(dto.content !== undefined && { content: dto.content }),
        ...(dto.notes !== undefined && { notes: dto.notes }),
        ...(dto.priority !== undefined && { priority: dto.priority }),
        ...(dto.duration !== undefined && { duration: dto.duration }),
        ...(dto.completed !== undefined && {
          completed: dto.completed,
          completedAt: dto.completed ? new Date() : null,
        }),
        ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
        ...(dto.dueDate !== undefined && {
          dueDate: dto.dueDate === null ? null : new Date(dto.dueDate),
        }),
        updatedAt: new Date(),
      },
      include: { tags: { include: { tag: true } } },
    });

    this.realtimeGateway?.broadcastToUser(userId, 'task:updated', updated);
    return { ...updated, tags: updated.tags.map((tt) => tt.tag) };
  }

  async softDelete(userId: string, id: string) {
    const task = await this.prisma.task.findUnique({
      where: { id },
      include: { list: true },
    });

    if (!task || task.isDeleted) {
      throw new NotFoundException(`Task ${id} not found`);
    }
    if (task.list.userId !== userId) {
      throw new ForbiddenException('You do not own this task');
    }

    const deleted = await this.prisma.task.update({
      where: { id },
      data: { isDeleted: true, updatedAt: new Date() },
    });

    // Soft-delete subtasks as well
    await this.prisma.task.updateMany({
      where: { parentId: id, isDeleted: false },
      data: { isDeleted: true, updatedAt: new Date() },
    });

    this.realtimeGateway?.broadcastToUser(userId, 'task:deleted', { id });
    return deleted;
  }

  async reorder(userId: string, items: ReorderItem[]) {
    if (!items.length) {return [];}

    // Verify all tasks belong to this user in a single query
    const taskIds = items.map((i) => i.id);
    const tasks = await this.prisma.task.findMany({
      where: { id: { in: taskIds }, isDeleted: false },
      include: { list: true },
    });

    if (tasks.length !== taskIds.length) {
      throw new NotFoundException('One or more tasks were not found');
    }
    for (const t of tasks) {
      if (t.list.userId !== userId) {
        throw new ForbiddenException('You do not own one or more of these tasks');
      }
    }

    // Apply reorder in a transaction
    const updated = await this.prisma.$transaction(
      items.map((item) =>
        this.prisma.task.update({
          where: { id: item.id },
          data: { sortOrder: item.sortOrder, updatedAt: new Date() },
        }),
      ),
    );

    return updated;
  }
}
