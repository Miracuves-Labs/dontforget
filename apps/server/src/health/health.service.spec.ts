import { HealthService } from './health.service';

describe('HealthService', () => {
  const prisma = {
    $queryRaw: jest.fn(),
  };

  let service: HealthService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new HealthService(prisma as never);
  });

  test('reports connected database when query succeeds', async () => {
    prisma.$queryRaw.mockResolvedValue([{ ok: 1 }]);

    const health = await service.getHealthStatus();

    expect(health.status).toBe('ok');
    expect(health.database).toBe('connected');
    expect(health.timestamp).toBeDefined();
    expect(health.uptime).toBeGreaterThanOrEqual(0);
  });

  test('reports disconnected database but keeps service status ok on failure', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('db unavailable'));

    const health = await service.getHealthStatus();

    expect(health.status).toBe('ok');
    expect(health.database).toBe('disconnected');
    expect(health.databaseError).toContain('db unavailable');
  });
});
