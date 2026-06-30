import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TagsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(userId: string) {
    return this.prisma.tag.findMany({
      where: { userId },
      orderBy: { name: 'asc' },
    });
  }

  create(userId: string, dto: { name: string; color?: string }) {
    return this.prisma.tag.create({
      data: { userId, name: dto.name, color: dto.color },
    });
  }

  async delete(userId: string, id: string): Promise<void> {
    const tag = await this.prisma.tag.findUnique({ where: { id } });
    if (!tag) {throw new NotFoundException('Tag not found');}
    if (tag.userId !== userId) {throw new ForbiddenException();}
    await this.prisma.tag.delete({ where: { id } });
  }

  async assignToTask(
    userId: string,
    taskId: string,
    tagId: string,
  ): Promise<void> {
    const [task, tag] = await Promise.all([
      this.prisma.task.findUnique({ where: { id: taskId }, include: { list: true } }),
      this.prisma.tag.findUnique({ where: { id: tagId } }),
    ]);
    if (!task) {throw new NotFoundException('Task not found');}
    if (!tag) {throw new NotFoundException('Tag not found');}
    if (task.list.userId !== userId || tag.userId !== userId)
      {throw new ForbiddenException();}

    await this.prisma.taskTag.upsert({
      where: { taskId_tagId: { taskId, tagId } },
      create: { taskId, tagId },
      update: {},
    });
  }

  async removeFromTask(
    userId: string,
    taskId: string,
    tagId: string,
  ): Promise<void> {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: { list: true },
    });
    if (!task) {throw new NotFoundException('Task not found');}
    if (task.list.userId !== userId) {throw new ForbiddenException();}

    await this.prisma.taskTag.deleteMany({ where: { taskId, tagId } });
  }
}
