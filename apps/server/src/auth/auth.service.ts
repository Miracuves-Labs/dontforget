import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Device } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSessionDto, AuthProvider } from './dto/create-session.dto';
import { OAuth2Client } from 'google-auth-library';
import * as appleSignin from 'node-apple-signin';

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
}

export interface SessionResult {
  success: boolean;
  data?: {
    token: string;
    user: SessionUser;
    expiresAt: Date;
  };
  error?: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly googleClient: OAuth2Client;

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {
    this.googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
  }

  async createSession(dto: CreateSessionDto): Promise<SessionResult> {
    try {
      let userInfo: { id: string; email: string; name?: string };

      if (dto.provider === AuthProvider.GOOGLE) {
        userInfo = await this.verifyGoogleToken(dto.token);
      } else if (dto.provider === AuthProvider.APPLE) {
        userInfo = await this.verifyAppleToken(dto.token);
      } else {
        return { success: false, error: 'Unsupported provider' };
      }

      // Find or create user
      const user = await this.findOrCreateUser(userInfo, dto.provider);

      // Generate JWT
      const payload = { sub: user.id, email: user.email };
      const token = this.jwtService.sign(payload, { expiresIn: '30d' });
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

      // Update last sync
      await this.prisma.user.update({
        where: { id: user.id },
        data: { lastSyncAt: new Date() },
      });

      return {
        success: true,
        data: {
          token,
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
          },
          expiresAt,
        },
      };
    } catch (error) {
      this.logger.error('Failed to create session', error);
      return { success: false, error: 'Authentication failed' };
    }
  }

  private async verifyGoogleToken(token: string): Promise<{ id: string; email: string; name?: string }> {
    try {
      const ticket = await this.googleClient.verifyIdToken({
        idToken: token,
        audience: process.env.GOOGLE_CLIENT_ID,
      });

      const payload = ticket.getPayload();
      if (!payload?.sub || !payload?.email) {
        throw new Error('Invalid Google token payload');
      }

      return {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
      };
    } catch (error) {
      this.logger.error('Failed to verify Google token', error);
      throw new Error('Invalid Google token');
    }
  }

  private async verifyAppleToken(token: string): Promise<{ id: string; email: string; name?: string }> {
    try {
      const payload = await appleSignin.verifyIdToken(token, {
        audience: process.env.APPLE_CLIENT_ID,
        ignoreExpiration: false,
      });

      if (!payload.sub || !payload.email) {
        throw new Error('Invalid Apple token payload');
      }

      return {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
      };
    } catch (error) {
      this.logger.error('Failed to verify Apple token', error);
      throw new Error('Invalid Apple token');
    }
  }

  private async findOrCreateUser(
    userInfo: { id: string; email: string; name?: string },
    provider: AuthProvider,
  ) {
    // Try to find existing user by provider ID or email
    let user = provider === AuthProvider.GOOGLE 
      ? await this.prisma.user.findFirst({
          where: { 
            OR: [
              { googleId: userInfo.id },
              { email: userInfo.email }
            ]
          },
        })
      : await this.prisma.user.findFirst({
          where: { 
            OR: [
              { appleId: userInfo.id },
              { email: userInfo.email }
            ]
          },
        });

    if (user) {
      // Update existing user with provider ID if needed
      const needsUpdate = provider === AuthProvider.GOOGLE 
        ? !user.googleId 
        : !user.appleId;
        
      if (needsUpdate) {
        const updateData = provider === AuthProvider.GOOGLE 
          ? { googleId: userInfo.id }
          : { appleId: userInfo.id };
          
        user = await this.prisma.user.update({
          where: { id: user.id },
          data: updateData,
        });
      }
    } else {
      // Create new user
      const createData = {
        email: userInfo.email,
        name: userInfo.name,
        ...(provider === AuthProvider.GOOGLE 
          ? { googleId: userInfo.id }
          : { appleId: userInfo.id }
        ),
      };
      
      user = await this.prisma.user.create({
        data: createData,
      });
    }

    return user;
  }

  async createDemoSession(): Promise<SessionResult> {
    try {
      // Find or create demo user
      let user = await this.prisma.user.findFirst({
        where: { email: 'demo@dontforget.app' },
      });

      if (!user) {
        user = await this.prisma.user.create({
          data: {
            email: 'demo@dontforget.app',
            name: 'Demo User',
          },
        });
      }

      // Generate JWT
      const payload = { sub: user.id, email: user.email };
      const token = this.jwtService.sign(payload, { expiresIn: '30d' });
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

      return {
        success: true,
        data: {
          token,
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
          },
          expiresAt,
        },
      };
    } catch (error) {
      this.logger.error('Failed to create demo session', error);
      return { success: false, error: 'Demo auth failed' };
    }
  }

  async registerDevice(userId: string, deviceId: string): Promise<{ success: boolean; data?: { device: Device }; error?: string }> {
    try {
      const device = await this.prisma.device.upsert({
        where: { id: deviceId },
        update: { 
          userId: userId,
          lastSyncAt: new Date(),
        },
        create: {
          id: deviceId,
          userId: userId,
          lastSyncAt: new Date(),
        },
      });

      return {
        success: true,
        data: { device },
      };
    } catch (error) {
      this.logger.error('Device registration failed', error);
      return {
        success: false,
        error: 'Failed to register device',
      };
    }
  }
}