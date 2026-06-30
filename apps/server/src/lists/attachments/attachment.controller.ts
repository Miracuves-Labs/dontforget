import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { AttachmentService } from './attachment.service';
import { AttachmentUploadService } from './attachment-upload.service';

type CreateAttachmentBody = {
  id: string;
  listId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  storageKey: string;
};

@Controller('lists/attachments')
@UseGuards(JwtAuthGuard)
export class AttachmentController {
  constructor(
    private readonly attachmentService: AttachmentService,
    private readonly attachmentUploadService: AttachmentUploadService,
  ) {}

  @Post('upload-target')
  async getUploadTarget(@Body() body: { listId: string; fileName: string }) {
    return this.attachmentUploadService.createUploadTarget(body.listId, body.fileName);
  }

  @Post()
  async create(@Body() body: CreateAttachmentBody) {
    return this.attachmentService.create({
      id: body.id,
      listId: body.listId,
      fileName: body.fileName,
      contentType: body.contentType,
      sizeBytes: body.sizeBytes,
      storageKey: body.storageKey,
    });
  }
}
