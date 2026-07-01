import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { SharedListController } from './shared-list/shared-list.controller';
import { SharedListService } from './shared-list.service';
import { AttachmentController } from './attachments/attachment.controller';
import { AttachmentListController } from './attachments/attachment-list.controller';
import { AttachmentService } from './attachments/attachment.service';
import { AttachmentUploadService } from './attachments/attachment-upload.service';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [SharedListController, AttachmentController, AttachmentListController],
  providers: [
    SharedListService,
    AttachmentService,
    AttachmentUploadService,
  ],
  exports: [SharedListService],
})
export class SharedListModule {}
