import { Injectable } from '@nestjs/common';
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

  async listBySharedListId(listId: string): Promise<AttachmentRecord[]> {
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
    input: Omit<AttachmentRecord, 'createdAt'>,
  ): Promise<AttachmentRecord> {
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
}
