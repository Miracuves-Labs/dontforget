import {
  Controller,
  Post,
  Get,
  Body,
  Request,
  UseGuards,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard';
import { AuthService } from './auth.service';
import type { AuthenticatedRequest } from './authenticated-request';
import { CreateSessionDto } from './dto/create-session.dto';

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
}

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(private readonly authService: AuthService) {}

  @Post('device')
  @UseGuards(JwtAuthGuard)
  async registerDevice(@Request() req: AuthenticatedRequest, @Body() deviceData: { deviceId: string }) {
    try {
      const userId = req.user.sub;
      this.logger.log(`Registering device for user: ${userId}`);

      const result = await this.authService.registerDevice(userId, deviceData.deviceId);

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
      this.logger.error('Failed to register device', error);

      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException(
        {
          message: 'Device registration failed',
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post('demo')
  async demoSession() {
    try {
      this.logger.log('Creating demo session');

      const result = await this.authService.createDemoSession();

      if (!result.success) {
        throw new HttpException(
          {
            message: result.error,
            statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          },
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }

      return {
        success: true,
        data: result.data,
      };
    } catch (error) {
      this.logger.error('Failed to create demo session', error);

      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException(
        {
          message: 'Demo auth failed',
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post('session')
  async createSession(@Body() createSessionDto: CreateSessionDto) {
    try {
      this.logger.log(
        `Creating session for provider: ${createSessionDto.provider}`,
      );

      const result = await this.authService.createSession(createSessionDto);

      if (!result.success) {
        throw new HttpException(
          {
            message: result.error,
            statusCode: HttpStatus.UNAUTHORIZED,
          },
          HttpStatus.UNAUTHORIZED,
        );
      }

      return {
        success: true,
        data: result.data,
      };
    } catch (error) {
      this.logger.error('Failed to create session', error);

      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException(
        {
          message: 'Authentication failed',
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}