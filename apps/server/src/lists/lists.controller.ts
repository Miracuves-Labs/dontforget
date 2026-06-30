import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Request,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ListsService, CreateListDto, UpdateListDto } from './lists.service';

@Controller('lists')
@UseGuards(JwtAuthGuard)
export class ListsController {
  constructor(private readonly listsService: ListsService) {}

  @Get()
  async getLists(@Request() req: any) {
    const userId: string = req.user.sub;
    const lists = await this.listsService.findAll(userId);
    return { success: true, data: lists };
  }

  @Post()
  async createList(@Request() req: any, @Body() dto: CreateListDto) {
    const userId: string = req.user.sub;
    const list = await this.listsService.create(userId, dto);
    return { success: true, data: list };
  }

  @Patch(':id')
  async updateList(
    @Request() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateListDto,
  ) {
    const userId: string = req.user.sub;
    const list = await this.listsService.update(userId, id, dto);
    return { success: true, data: list };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async deleteList(@Request() req: any, @Param('id') id: string) {
    const userId: string = req.user.sub;
    const result = await this.listsService.softDelete(userId, id);
    return { success: true, data: result };
  }
}
