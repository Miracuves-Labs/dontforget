import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AddSharedListMemberDto, CreateSharedListDto, UpdateSharedListDto } from './shared-list.dto';

type SharedListRole = 'owner' | 'editor' | 'viewer';

type SharedListMember = {
  userId: string;
  role: SharedListRole;
  addedAt: string;
};

type SharedListEnvelope = {
  id: string;
  ownerUserId: string;
  name: string;
  description?: string | null;
  archived: boolean;
  members: SharedListMember[];
  createdAt: string;
  updatedAt: string;
};

@Injectable()
export class SharedListService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateSharedListDto): Promise<SharedListEnvelope> {
    const list = await this.prisma.list.create({
      data: {
        userId,
        name: dto.name,
        description: dto.description,
        members: {
          create: [
            { userId, role: 'owner' },
            ...(dto.memberUserIds ?? [])
              .filter(id => id && id !== userId)
              .map(memberUserId => ({ userId: memberUserId, role: 'editor' as const })),
          ],
        },
      },
      include: { members: true },
    });

    return this.toEnvelope(list);
  }

  async findAllForUser(userId: string): Promise<SharedListEnvelope[]> {
    const lists = await this.prisma.list.findMany({
      where: {
        isDeleted: false,
        members: { some: { userId } },
      },
      include: { members: true },
      orderBy: { updatedAt: 'desc' },
    });

    return lists.map(list => this.toEnvelope(list));
  }

  async update(userId: string, listId: string, dto: UpdateSharedListDto): Promise<SharedListEnvelope | null> {
    const existing = await this.prisma.list.findFirst({
      where: {
        id: listId,
        isDeleted: false,
        members: { some: { userId, role: 'owner' } },
      },
    });

    if (!existing) {
      return null;
    }

    const updated = await this.prisma.list.update({
      where: { id: listId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.archived !== undefined ? { isDeleted: dto.archived } : {}),
      },
      include: { members: true },
    });

    return this.toEnvelope(updated);
  }

  async addMember(userId: string, listId: string, dto: AddSharedListMemberDto): Promise<SharedListEnvelope | null> {
    const canEdit = await this.prisma.list.findFirst({
      where: {
        id: listId,
        isDeleted: false,
        members: { some: { userId, role: { in: ['owner', 'editor'] } } },
      },
    });

    if (!canEdit) {
      return null;
    }

    const existing = await this.prisma.sharedListMember.findUnique({
      where: { listId_userId: { listId, userId: dto.userId } },
    });

    if (!existing) {
      await this.prisma.sharedListMember.create({
        data: {
          listId,
          userId: dto.userId,
          role: (dto.role as SharedListRole | undefined) ?? 'editor',
        },
      });
    }

    const list = await this.prisma.list.findUnique({
      where: { id: listId },
      include: { members: true },
    });

    if (!list) {
      return null;
    }

    return this.toEnvelope(list);
  }

  buildReminderDeepLink(reminderId: string): string {
    return `dontforget://reminder/${encodeURIComponent(reminderId)}`;
  }

  buildSharedListDeepLink(listId: string): string {
    return `dontforget://shared-list/${encodeURIComponent(listId)}`;
  }

  private toEnvelope(
    list: {
      id: string;
      userId: string;
      name: string;
      description: string | null;
      isDeleted: boolean;
      createdAt: Date;
      updatedAt: Date;
      members: { userId: string; role: 'owner' | 'editor' | 'viewer'; addedAt: Date }[];
    },
  ): SharedListEnvelope {
    return {
      id: list.id,
      ownerUserId: list.userId,
      name: list.name,
      description: list.description,
      archived: list.isDeleted,
      members: list.members.map(m => ({
        userId: m.userId,
        role: m.role,
        addedAt: m.addedAt.toISOString(),
      })),
      createdAt: list.createdAt.toISOString(),
      updatedAt: list.updatedAt.toISOString(),
    };
  }
}
