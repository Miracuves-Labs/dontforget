import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { AuthProvider } from './dto/create-session.dto';

describe('AuthService', () => {
  const prisma = {
    user: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    device: {
      upsert: jest.fn(),
    },
  };

  const jwtService = {
    sign: jest.fn(() => 'signed-jwt'),
  } as unknown as JwtService;

  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AuthService(prisma as never, jwtService);
  });

  test('creates session for google user and issues jwt', async () => {
    (
      jest.spyOn(service as any, 'verifyGoogleToken') as jest.Mock
    ).mockResolvedValue({
      id: 'google-sub',
      email: 'user@acme.dev',
      name: 'User A',
    });

    prisma.user.findFirst.mockResolvedValue({
      id: 'u_1',
      email: 'user@acme.dev',
      name: 'User A',
      googleId: 'google-sub',
    });
    prisma.user.update.mockResolvedValue({
      id: 'u_1',
      email: 'user@acme.dev',
      name: 'User A',
      googleId: 'google-sub',
    });

    const result = await service.createSession({
      provider: AuthProvider.GOOGLE,
      token: 'google-token',
    });

    expect(result.success).toBe(true);
    expect(jwtService.sign).toHaveBeenCalled();
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'u_1' } }),
    );
  });

  test('returns unsupported provider error', async () => {
    const result = await service.createSession({
      provider: 'github' as AuthProvider,
      token: 'token',
    });

    expect(result).toEqual({ success: false, error: 'Unsupported provider' });
  });

  test('registers device with upsert', async () => {
    prisma.device.upsert.mockResolvedValue({ id: 'device_1', userId: 'u_1' });

    const result = await service.registerDevice('u_1', 'device_1');

    expect(result.success).toBe(true);
    expect(prisma.device.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'device_1' },
      }),
    );
  });
});
