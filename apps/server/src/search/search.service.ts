import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface TaskSearchResult {
  id: string;
  content: string;
  notes: string | null;
  dueDate: Date | null;
  priority: number | null;
  listId: string;
  listName: string;
}

@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  async searchTasks(userId: string, query: string): Promise<TaskSearchResult[]> {
    if (query.length < 2) {
      return [];
    }

    const q = query.slice(0, 200);

    const lists = await this.prisma.list.findMany({
      where: { userId, isDeleted: false },
      select: { id: true, name: true },
    });

    if (lists.length === 0) {
      return [];
    }

    const listIds = lists.map((l) => l.id);
    const listNameById = new Map(lists.map((l) => [l.id, l.name]));

    const tasks = await this.prisma.task.findMany({
      where: {
        listId: { in: listIds },
        isDeleted: false,
        OR: [
          { content: { contains: q, mode: 'insensitive' } },
          { notes: { contains: q, mode: 'insensitive' } },
        ],
      },
      select: {
        id: true,
        content: true,
        notes: true,
        dueDate: true,
        priority: true,
        completed: true,
        listId: true,
      },
      take: 50,
    });

    return tasks.map((t) => ({
      ...t,
      listName: listNameById.get(t.listId) ?? '',
    }));
  }

  async searchLists(userId: string, query: string) {
    const q = query.slice(0, 200);
    if (q.length < 1) return [];
    return this.prisma.list.findMany({
      where: {
        userId,
        isDeleted: false,
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
        ],
      },
      select: { id: true, name: true, emoji: true, color: true },
      take: 20,
    });
  }
}
