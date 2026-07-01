import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export type AttachmentRecord = {
  id: string;
  listId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  storageKey: string;
  createdAt: string;
};

@Injectable()
export class AttachmentService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertListOwnership(userId: string, listId: string) {
    const list = await this.prisma.list.findUnique({ where: { id: listId } });
    if (!list || list.isDeleted) {
      throw new NotFoundException(`List ${listId} not found`);
    }
    if (list.userId !== userId) {
      const membership = await this.prisma.sharedListMember.findFirst({
        where: { listId, userId },
      });
      if (!membership) {
        throw new ForbiddenException('You do not have access to this list');
      }
    }
  }

  async listBySharedListId(userId: string, listId: string): Promise<AttachmentRecord[]> {
    await this.assertListOwnership(userId, listId);
    const attachments = await this.prisma.attachment.findMany({
      where: { listId },
      orderBy: { createdAt: 'desc' },
    });
    return attachments.map((a) => ({
      id: a.id,
      listId: a.listId,
      fileName: a.fileName,
      contentType: a.contentType,
      sizeBytes: a.sizeBytes,
      storageKey: a.storageKey,
      createdAt: a.createdAt.toISOString(),
    }));
  }

  async create(
    userId: string,
    input: Omit<AttachmentRecord, 'createdAt'>,
  ): Promise<AttachmentRecord> {
    await this.assertListOwnership(userId, input.listId);
    const attachment = await this.prisma.attachment.create({
      data: {
        id: input.id,
        listId: input.listId,
        fileName: input.fileName,
        contentType: input.contentType,
        sizeBytes: input.sizeBytes,
        storageKey: input.storageKey,
      },
    });
    return {
      id: attachment.id,
      listId: attachment.listId,
      fileName: attachment.fileName,
      contentType: attachment.contentType,
      sizeBytes: attachment.sizeBytes,
      storageKey: attachment.storageKey,
      createdAt: attachment.createdAt.toISOString(),
    };
  }

  async delete(userId: string, attachmentId: string): Promise<void> {
    const attachment = await this.prisma.attachment.findUnique({
      where: { id: attachmentId },
      include: { list: true },
    });
    if (!attachment) {
      throw new NotFoundException(`Attachment ${attachmentId} not found`);
    }
    await this.assertListOwnership(userId, attachment.listId);
    await this.prisma.attachment.delete({ where: { id: attachmentId } });
  }
}
