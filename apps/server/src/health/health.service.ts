import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class HealthService {
  constructor(private prisma: PrismaService) {}

  async getHealthStatus() {
    let databaseStatus = 'disconnected';
    let hasError = false;
    let errorMessage = '';

    try {
      // Try to check database connection
      await this.prisma.$queryRaw`SELECT 1`;
      databaseStatus = 'connected';
    } catch (error) {
      // Database connection failed, but service is still healthy
      databaseStatus = 'disconnected';
      errorMessage = error instanceof Error ? error.message : 'Unknown database error';
    }

    return {
      status: 'ok', // Service is healthy even without database
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      database: databaseStatus,
      ...(errorMessage && { databaseError: errorMessage }),
      version: process.env.npm_package_version || '0.1.0',
    };
  }
}