import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { NotificationsService } from './notifications.service';
import { PrismaService } from '../prisma/prisma.service';

describe('NotificationsService', () => {
  let service: NotificationsService;
  let prisma: { device: { findMany: jest.Mock } };

  beforeEach(async () => {
    prisma = {
      device: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => {
              const env: Record<string, string> = {
                PUSH_ENABLED: 'false',
                FCM_SERVER_KEY: '',
                // No APNS_* keys — service must boot unconfigured.
              };
              return env[key];
            },
          },
        },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
  });

  it('boots and resolves sendPush without APNS config (no-op path)', async () => {
    await expect(service.sendPush('user_1', 'hi', 'body')).resolves.toBeUndefined();
    expect(prisma.device.findMany).toHaveBeenCalledWith({
      where: { userId: 'user_1', pushToken: { not: null } },
      select: { pushToken: true, platform: true },
    });
  });

  it('swallows device-query failures so callers never crash', async () => {
    prisma.device.findMany.mockRejectedValueOnce(new Error('db down'));
    await expect(service.sendPush('user_1', 'hi', 'body')).resolves.toBeUndefined();
  });

  it('routes ios devices to APNS (no-config warn path)', async () => {
    prisma.device.findMany.mockResolvedValueOnce([
      { pushToken: 'abc', platform: 'ios' },
    ]);
    await expect(service.sendPush('user_1', 'title', 'body')).resolves.toBeUndefined();
  });
});
