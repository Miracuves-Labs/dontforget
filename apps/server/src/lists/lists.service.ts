import { ForbiddenException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

export interface CreateListDto {
  name: string;
  description?: string;
  color?: string;
  emoji?: string;
  cover?: string;
  isFavorite?: boolean;
}

export interface UpdateListDto {
  name?: string;
  description?: string;
  color?: string;
  emoji?: string;
  cover?: string;
  isFavorite?: boolean;
}

@Injectable()
export class ListsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly realtimeGateway?: RealtimeGateway,
  ) {}

  async findAll(userId: string) {
    const lists = await this.prisma.list.findMany({
      where: { userId, isDeleted: false },
      orderBy: [{ isFavorite: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    const listIds = lists.map((l) => l.id);
    if (listIds.length === 0) return lists;

    const counts = await this.prisma.task.groupBy({
      by: ['listId'],
      where: { listId: { in: listIds }, isDeleted: false },
      _count: { _all: true },
    });
    const openCounts = await this.prisma.task.groupBy({
      by: ['listId'],
      where: { listId: { in: listIds }, isDeleted: false, completed: false },
      _count: { _all: true },
    });
    const totalMap = new Map(counts.map((c) => [c.listId, c._count._all]));
    const openMap = new Map(openCounts.map((c) => [c.listId, c._count._all]));

    return lists.map((l) => ({
      ...l,
      taskCount: totalMap.get(l.id) ?? 0,
      openTaskCount: openMap.get(l.id) ?? 0,
    }));
  }

  async create(userId: string, dto: CreateListDto) {
    const list = await this.prisma.list.create({
      data: {
        userId,
        name: dto.name,
        description: dto.description,
        color: dto.color,
        emoji: dto.emoji,
        cover: dto.cover,
        isFavorite: dto.isFavorite ?? false,
      },
    });
    this.realtimeGateway?.broadcastToUser(userId, 'list:created', list);
    return list;
  }

  async update(userId: string, id: string, dto: UpdateListDto) {
    await this.assertOwnership(userId, id);
    const list = await this.prisma.list.update({
      where: { id },
      data: { ...dto, updatedAt: new Date() },
    });
    this.realtimeGateway?.broadcastToUser(userId, 'list:updated', list);
    return list;
  }

  async softDelete(userId: string, id: string) {
    await this.assertOwnership(userId, id);
    await this.prisma.$transaction([
      this.prisma.task.updateMany({
        where: { listId: id },
        data: { isDeleted: true, updatedAt: new Date() },
      }),
      this.prisma.list.update({
        where: { id },
        data: { isDeleted: true, updatedAt: new Date() },
      }),
    ]);
    this.realtimeGateway?.broadcastToUser(userId, 'list:deleted', { id });
    return { id };
  }

  private async assertOwnership(userId: string, listId: string): Promise<void> {
    const list = await this.prisma.list.findUnique({
      where: { id: listId },
      select: { userId: true },
    });
    if (!list) {throw new NotFoundException('List not found');}
    if (list.userId !== userId) {throw new ForbiddenException('Access denied');}
  }
}
