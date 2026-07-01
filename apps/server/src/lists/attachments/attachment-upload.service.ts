import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { PrismaService } from '../../prisma/prisma.service';

export type UploadTarget = {
  uploadUrl: string;
  publicUrl: string;
  storageKey: string;
};

@Injectable()
export class AttachmentUploadService {
  private readonly s3: S3Client;
  private readonly bucket: string;
  private readonly endpoint: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.endpoint = this.configService.get<string>('S3_ENDPOINT', '');
    this.bucket = this.configService.get<string>('S3_BUCKET', 'dontforget-uploads');

    this.s3 = new S3Client({
      endpoint: this.endpoint || undefined,
      region: this.configService.get<string>('S3_REGION', 'us-east-1'),
      credentials: {
        accessKeyId: this.configService.get<string>('S3_ACCESS_KEY_ID', ''),
        secretAccessKey: this.configService.get<string>('S3_SECRET_ACCESS_KEY', ''),
      },
      forcePathStyle: this.endpoint ? true : undefined,
    });
  }

  async createUploadTarget(
    userId: string,
    listId: string,
    fileName: string,
  ): Promise<UploadTarget> {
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

    const safeName = encodeURIComponent(fileName.trim() || 'file');
    const storageKey = `shared-lists/${listId}/${Date.now()}-${safeName}`;

    const uploadUrl = await getSignedUrl(
      this.s3,
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
      }),
      { expiresIn: 3600 },
    );

    const publicUrl = this.endpoint
      ? `${this.endpoint}/${this.bucket}/${storageKey}`
      : `https://${this.bucket}.s3.amazonaws.com/${storageKey}`;

    return { uploadUrl, publicUrl, storageKey };
  }
}
