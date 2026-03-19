import { AuthService } from '../../services/AuthService';

const mockApiRequest = jest.fn();
const mockSyncSetAuthToken = jest.fn();

jest.mock('../../services/api', () => ({
  ApiService: {
    request: (...args: unknown[]) => mockApiRequest(...args),
  },
}));

jest.mock('../../services/SyncService', () => ({
  SyncService: {
    getInstance: () => ({
      setAuthToken: mockSyncSetAuthToken,
    }),
  },
}));

describe('auth-flow integration', () => {
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    Reflect.set(AuthService as unknown as object, 'instance', undefined);
    service = AuthService.getInstance();
  });

  test('completes google sign-in and propagates token to sync service', async () => {
    mockApiRequest.mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          token: 'jwt-token',
          user: { id: 'u_1', email: 'user@acme.dev' },
          expiresAt: '2027-01-01T00:00:00.000Z',
        },
      }),
    });

    const result = await service.signInWithGoogle('google-token');

    expect(result.success).toBe(true);
    expect(service.isAuthenticated()).toBe(true);
    expect(service.getAuthToken()).toBe('jwt-token');
    expect(mockSyncSetAuthToken).toHaveBeenCalledWith('jwt-token');
  });

  test('returns auth failure message from backend response', async () => {
    mockApiRequest.mockResolvedValue({
      ok: false,
      json: async () => ({ success: false, message: 'invalid provider token' }),
    });

    const result = await service.signInWithApple('apple-token');

    expect(result.success).toBe(false);
    expect(result.error).toBe('invalid provider token');
    expect(service.isAuthenticated()).toBe(false);
  });

  test('handles network errors gracefully', async () => {
    mockApiRequest.mockRejectedValue(new Error('network down'));

    const result = await service.signInWithGoogle('token');

    expect(result.success).toBe(false);
    expect(result.error).toBe('network down');
  });

  test('signOut clears auth state and sync token', async () => {
    mockApiRequest.mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          token: 'jwt-token',
          user: { id: 'u_1' },
          expiresAt: '2027-01-01T00:00:00.000Z',
        },
      }),
    });

    await service.signInWithGoogle('token');
    service.signOut();

    expect(service.getAuthToken()).toBeNull();
    expect(service.getCurrentUser()).toBeNull();
    expect(mockSyncSetAuthToken).toHaveBeenLastCalledWith('');
  });
});
