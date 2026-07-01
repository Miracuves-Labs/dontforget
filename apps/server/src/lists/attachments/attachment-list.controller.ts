import { Controller, Get, Param, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { AttachmentService } from './attachment.service';

@Controller('lists/attachments/list')
@UseGuards(JwtAuthGuard)
export class AttachmentListController {
  constructor(private readonly attachmentService: AttachmentService) {}

  @Get(':listId')
  async list(@Request() req: any, @Param('listId') listId: string) {
    const userId: string = req.user.sub;
    return this.attachmentService.listBySharedListId(userId, listId);
  }
}
