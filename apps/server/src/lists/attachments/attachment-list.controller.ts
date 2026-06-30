import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { AttachmentService } from './attachment.service';

@Controller('lists/attachments/list')
@UseGuards(JwtAuthGuard)
export class AttachmentListController {
  constructor(private readonly attachmentService: AttachmentService) {}

  @Get(':listId')
  async list(@Param('listId') listId: string) {
    return this.attachmentService.listBySharedListId(listId);
  }
}
