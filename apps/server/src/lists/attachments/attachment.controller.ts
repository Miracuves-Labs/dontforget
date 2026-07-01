import { Body, Controller, Delete, HttpCode, HttpStatus, Param, Post, Request, UseGuards } from '@nestjs/common';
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
  async getUploadTarget(@Request() req: any, @Body() body: { listId: string; fileName: string }) {
    const userId: string = req.user.sub;
    return this.attachmentUploadService.createUploadTarget(userId, body.listId, body.fileName);
  }

  @Post()
  async create(@Request() req: any, @Body() body: CreateAttachmentBody) {
    const userId: string = req.user.sub;
    return this.attachmentService.create(userId, {
      id: body.id,
      listId: body.listId,
      fileName: body.fileName,
      contentType: body.contentType,
      sizeBytes: body.sizeBytes,
      storageKey: body.storageKey,
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async delete(@Request() req: any, @Param('id') id: string) {
    const userId: string = req.user.sub;
    await this.attachmentService.delete(userId, id);
    return { success: true, data: { id } };
  }
}
