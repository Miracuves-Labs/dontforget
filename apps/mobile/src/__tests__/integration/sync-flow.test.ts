import { SyncService } from '../../services/SyncService';

describe('sync-flow integration', () => {
  const mockFetch = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    Reflect.set(SyncService as unknown as object, 'instance', undefined);
    (globalThis as unknown as { fetch: typeof mockFetch }).fetch = mockFetch;
  });

  test('registers device with auth token', async () => {
    const service = SyncService.getInstance();
    service.setAuthToken('jwt_123');

    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: { device: { id: 'device_1' } },
      }),
    });

    const result = await service.registerDevice();

    expect(result.success).toBe(true);
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/auth/device'),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer jwt_123' }),
      }),
    );
  });

  test('push sync updates lastSyncAt on success', async () => {
    const service = SyncService.getInstance();
    service.setAuthToken('jwt_123');

    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: { lastSyncAt: '2026-03-07T16:00:00.000Z', conflicts: [] },
      }),
    });

    const result = await service.pushSync({
      lists: [],
      tasks: [],
      reminders: [],
    });

    expect(result.success).toBe(true);
    expect(service.getLastSyncAt()).toBe('2026-03-07T16:00:00.000Z');
  });

  test('pull sync sends since query and stores updated lastSyncAt', async () => {
    const service = SyncService.getInstance();
    service.setAuthToken('jwt_123');
    service.setLastSyncAt('2026-03-06T16:00:00.000Z');

    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          lists: [],
          tasks: [],
          reminders: [],
          lastSyncAt: '2026-03-07T16:00:00.000Z',
        },
      }),
    });

    const result = await service.pullSync();

    expect(result.success).toBe(true);
    const url = mockFetch.mock.calls[0]?.[0] as string;
    expect(url).toContain('/sync/pull?since=2026-03-06T16%3A00%3A00.000Z');
    expect(service.getLastSyncAt()).toBe('2026-03-07T16:00:00.000Z');
  });

  test('performFullSync runs register -> push -> pull and returns merged payload', async () => {
    const service = SyncService.getInstance();
    service.setAuthToken('jwt_123');

    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: { device: { id: 'd' } } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            lastSyncAt: '2026-03-07T16:00:00.000Z',
            conflicts: [{ id: 'c1' }],
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            lists: [],
            tasks: [],
            reminders: [],
            lastSyncAt: '2026-03-07T16:00:01.000Z',
          },
        }),
      });

    const result = await service.performFullSync({
      lists: [],
      tasks: [],
      reminders: [],
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.conflicts).toEqual([{ id: 'c1' }]);
    }
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  test('fails fast without auth token', async () => {
    const service = SyncService.getInstance();

    const result = await service.registerDevice();

    expect(result.success).toBe(false);
    expect(result.error).toBe('No auth token available');
  });
});
