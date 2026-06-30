import { ForbiddenException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

export interface CreateListDto {
  name: string;
  description?: string;
  color?: string;
  emoji?: string;
}

export interface UpdateListDto {
  name?: string;
  description?: string;
  color?: string;
  emoji?: string;
}

@Injectable()
export class ListsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly realtimeGateway?: RealtimeGateway,
  ) {}

  findAll(userId: string) {
    return this.prisma.list.findMany({
      where: { userId, isDeleted: false },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async create(userId: string, dto: CreateListDto) {
    const list = await this.prisma.list.create({
      data: {
        userId,
        name: dto.name,
        description: dto.description,
        color: dto.color,
        emoji: dto.emoji,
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
