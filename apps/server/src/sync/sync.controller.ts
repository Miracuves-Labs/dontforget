import {
  Controller,
  Post,
  Get,
  Body,
  Query,
  UseGuards,
  Request,
  Logger,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-request';
import { SyncService } from './sync.service';
import { PushSyncDto } from './dto/push-sync.dto';

@Controller('sync')
@UseGuards(JwtAuthGuard)
export class SyncController {
  private readonly logger = new Logger(SyncController.name);

  constructor(private readonly syncService: SyncService) {}

  @Post('push')
  async pushSync(@Request() req: AuthenticatedRequest, @Body() pushSyncDto: PushSyncDto) {
    try {
      const userId = req.user.sub;
      this.logger.log(`Push sync for user: ${userId}`);

      const result = await this.syncService.pushSync(userId, pushSyncDto);

      if (!result.success) {
        throw new HttpException(
          {
            message: result.error,
            statusCode: HttpStatus.BAD_REQUEST,
          },
          HttpStatus.BAD_REQUEST,
        );
      }

      return {
        success: true,
        data: result.data,
      };
    } catch (error) {
      this.logger.error('Failed to push sync', error);

      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException(
        {
          message: 'Sync push failed',
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('pull')
  async pullSync(
    @Request() req: AuthenticatedRequest,
    @Query('since') since?: string,
  ) {
    try {
      const userId = req.user.sub;
      const sinceDate = since ? new Date(since) : undefined;
      
      this.logger.log(`Pull sync for user: ${userId}, since: ${since ?? 'beginning'}`);

      const result = await this.syncService.pullSync(userId, sinceDate);

      if (!result.success) {
        throw new HttpException(
          {
            message: result.error,
            statusCode: HttpStatus.BAD_REQUEST,
          },
          HttpStatus.BAD_REQUEST,
        );
      }

      return {
        success: true,
        data: result.data,
      };
    } catch (error) {
      this.logger.error('Failed to pull sync', error);

      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException(
        {
          message: 'Sync pull failed',
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}