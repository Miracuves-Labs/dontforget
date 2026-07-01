import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { AddSharedListMemberDto, CreateSharedListDto, UpdateSharedListDto } from '../shared-list.dto';
import { SharedListService } from '../shared-list.service';

type RequestWithUser = {
  user: {
    sub: string;
  };
};

@Controller('lists/shared-list')
@UseGuards(JwtAuthGuard)
export class SharedListController {
  constructor(private readonly sharedListService: SharedListService) {}

  @Get()
  async findAll(@Req() req: RequestWithUser) {
    const userId = req.user.sub;
    return this.sharedListService.findAllForUser(userId);
  }

  @Post()
  async create(@Req() req: RequestWithUser, @Body() dto: CreateSharedListDto) {
    const userId = req.user.sub;
    return this.sharedListService.create(userId, dto);
  }

  @Patch(':listId')
  async update(
    @Req() req: RequestWithUser,
    @Param('listId') listId: string,
    @Body() dto: UpdateSharedListDto,
  ) {
    const userId = req.user.sub;
    return this.sharedListService.update(userId, listId, dto);
  }

  @Post(':listId/members')
  async addMember(
    @Req() req: RequestWithUser,
    @Param('listId') listId: string,
    @Body() dto: AddSharedListMemberDto,
  ) {
    const userId = req.user.sub;
    return this.sharedListService.addMember(userId, listId, dto);
  }

  @Delete(':listId/members/:memberUserId')
  @HttpCode(HttpStatus.OK)
  async removeMember(
    @Req() req: RequestWithUser,
    @Param('listId') listId: string,
    @Param('memberUserId') memberUserId: string,
  ) {
    const userId = req.user.sub;
    const data = await this.sharedListService.removeMember(userId, listId, memberUserId);
    return { success: true, data };
  }

  @Get('deep-link/reminder/:reminderId')
  reminderDeepLink(@Param('reminderId') reminderId: string) {
    return {
      url: this.sharedListService.buildReminderDeepLink(reminderId),
    };
  }

  @Get('deep-link/list/:listId')
  listDeepLink(@Param('listId') listId: string) {
    return {
      url: this.sharedListService.buildSharedListDeepLink(listId),
    };
  }
}
