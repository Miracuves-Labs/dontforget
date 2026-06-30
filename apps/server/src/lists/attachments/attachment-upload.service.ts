import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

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

  constructor(private readonly configService: ConfigService) {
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
    listId: string,
    fileName: string,
  ): Promise<UploadTarget> {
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
