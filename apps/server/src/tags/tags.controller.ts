import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Request,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { IsString, IsOptional } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TagsService } from './tags.service';

class CreateTagDto {
  @IsString()
  name!: string;

  @IsString()
  @IsOptional()
  color?: string;
}

@Controller()
@UseGuards(JwtAuthGuard)
export class TagsController {
  constructor(private readonly tagsService: TagsService) {}

  @Get('tags')
  async findAll(@Request() req: any) {
    const userId: string = req.user.sub;
    const tags = await this.tagsService.findAll(userId);
    return { success: true, data: tags };
  }

  @Post('tags')
  async create(@Request() req: any, @Body() dto: CreateTagDto) {
    const userId: string = req.user.sub;
    const tag = await this.tagsService.create(userId, dto);
    return { success: true, data: tag };
  }

  @Delete('tags/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Request() req: any, @Param('id') id: string) {
    const userId: string = req.user.sub;
    await this.tagsService.delete(userId, id);
  }

  @Post('tasks/:taskId/tags/:tagId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async assignToTask(
    @Request() req: any,
    @Param('taskId') taskId: string,
    @Param('tagId') tagId: string,
  ) {
    const userId: string = req.user.sub;
    await this.tagsService.assignToTask(userId, taskId, tagId);
  }

  @Delete('tasks/:taskId/tags/:tagId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeFromTask(
    @Request() req: any,
    @Param('taskId') taskId: string,
    @Param('tagId') tagId: string,
  ) {
    const userId: string = req.user.sub;
    await this.tagsService.removeFromTask(userId, taskId, tagId);
  }
}
