import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SharedListController } from './shared-list/shared-list.controller';
import { SharedListService } from './shared-list.service';
import { AttachmentController } from './attachments/attachment.controller';
import { AttachmentListController } from './attachments/attachment-list.controller';
import { AttachmentService } from './attachments/attachment.service';
import { AttachmentUploadService } from './attachments/attachment-upload.service';
import { ConfigService } from '@nestjs/config';
import { S3Client } from '@aws-sdk/client-s3';

@Module({
  imports: [AuthModule],
  controllers: [SharedListController, AttachmentController, AttachmentListController],
  providers: [
    SharedListService,
    AttachmentService,
    AttachmentUploadService,
    {
      provide: S3Client,
      useFactory: (configService: ConfigService) => {
        const endpoint = configService.get<string>('S3_ENDPOINT', '');
        return new S3Client({
          endpoint: endpoint || undefined,
          region: configService.get<string>('S3_REGION', 'us-east-1'),
          credentials: {
            accessKeyId: configService.get<string>('S3_ACCESS_KEY_ID', ''),
            secretAccessKey: configService.get<string>('S3_SECRET_ACCESS_KEY', ''),
          },
          forcePathStyle: endpoint ? true : undefined,
        });
      },
      inject: [ConfigService],
    },
  ],
  exports: [SharedListService],
})
export class SharedListModule {}
