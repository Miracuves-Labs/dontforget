import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Request,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TasksService, CreateTaskDto, UpdateTaskDto, ReorderItem } from './tasks.service';

@Controller('tasks')
@UseGuards(JwtAuthGuard)
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  async listTasks(
    @Request() req: any,
    @Query('listId') listId?: string,
  ) {
    const userId: string = req.user.sub;
    const tasks = await this.tasksService.findAll(userId, listId);
    return { success: true, data: tasks };
  }

  @Post()
  async createTask(
    @Request() req: any,
    @Body() dto: CreateTaskDto,
  ) {
    const userId: string = req.user.sub;
    const task = await this.tasksService.create(userId, dto);
    return { success: true, data: task };
  }

  // Must be defined BEFORE :id route to avoid route conflict
  @Patch('reorder')
  async reorderTasks(
    @Request() req: any,
    @Body() items: ReorderItem[],
  ) {
    const userId: string = req.user.sub;
    const updated = await this.tasksService.reorder(userId, items);
    return { success: true, data: updated };
  }

  @Patch(':id')
  async updateTask(
    @Request() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateTaskDto,
  ) {
    const userId: string = req.user.sub;
    const task = await this.tasksService.update(userId, id, dto);
    return { success: true, data: task };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async deleteTask(
    @Request() req: any,
    @Param('id') id: string,
  ) {
    const userId: string = req.user.sub;
    const task = await this.tasksService.softDelete(userId, id);
    return { success: true, data: task };
  }
}
