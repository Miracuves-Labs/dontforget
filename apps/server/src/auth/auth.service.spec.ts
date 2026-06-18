import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { AuthProvider } from './dto/create-session.dto';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Test doubles. We construct typed object literals and cast through `unknown`
 * (allowed at library boundaries) rather than spying on the real class. This
 * keeps call sites typed without tripping `@typescript-eslint/unbound-method`.
 */
function createPrismaMock() {
  return {
    user: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    device: {
      upsert: jest.fn(),
    },
  };
}

function createJwtMock(): JwtService {
  const sign = jest.fn(() => 'signed-jwt');
  return { sign } as unknown as JwtService;
}

describe('AuthService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let jwtSign: jest.Mock;
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma = createPrismaMock();
    const jwtService = createJwtMock();
    // Pull the mock reference off the typed object so assertions don't touch
    // the method-binding rules.
    jwtSign = jwtService.sign as unknown as jest.Mock;
    service = new AuthService(prisma as unknown as PrismaService, jwtService);
  });

  test('creates session for google user and issues jwt', async () => {
    // Stub the private verifier via its public surface (createSession is the
    // only caller). We monkey-patch the instance method directly to avoid
    // hitting the real Google verification path.
    const verifySpy = jest
      .spyOn(service as unknown as { verifyGoogleToken: (t: string) => Promise<unknown> }, 'verifyGoogleToken')
      .mockResolvedValue({ id: 'google-sub', email: 'user@acme.dev', name: 'User A' });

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
    expect(jwtSign).toHaveBeenCalledTimes(1);
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'u_1' } }),
    );
    verifySpy.mockRestore();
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
