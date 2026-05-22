import Geolocation from 'react-native-geolocation-service';
import { check, RESULTS } from 'react-native-permissions';
import { LocationService } from '../LocationService';

jest.mock('../../data/repos/ReminderRepo', () => ({
  ReminderRepo: jest.fn(() => ({
    findById: jest.fn(),
  })),
}));

jest.mock('react-native-geolocation-service', () => ({
  __esModule: true,
  default: {
    getCurrentPosition: jest.fn(),
  },
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'ios', Version: 17 },
  Alert: { alert: jest.fn() },
  Linking: { openSettings: jest.fn() },
  PermissionsAndroid: {},
}));

jest.mock('react-native-permissions', () => ({
  PERMISSIONS: {
    IOS: {
      LOCATION_WHEN_IN_USE: 'ios.permission.location_when_in_use',
      LOCATION_ALWAYS: 'ios.permission.location_always',
    },
    ANDROID: {
      ACCESS_FINE_LOCATION: 'android.permission.access_fine_location',
      ACCESS_BACKGROUND_LOCATION: 'android.permission.access_background_location',
    },
  },
  RESULTS: {
    GRANTED: 'granted',
    DENIED: 'denied',
    BLOCKED: 'blocked',
  },
  check: jest.fn(),
  request: jest.fn(),
}));

describe('LocationService', () => {
  const mockCheck = jest.mocked(check);
  const mockGetCurrentPosition = jest.mocked(Geolocation.getCurrentPosition);

  beforeEach(() => {
    jest.clearAllMocks();
    Reflect.set(LocationService as unknown as object, 'instance', null);
  });

  test('calculates distance between coordinates', () => {
    const service = LocationService.getInstance();
    const distance = service.calculateDistance(37.7749, -122.4194, 40.7128, -74.0060);

    expect(distance).toBeGreaterThan(4_100_000);
    expect(distance).toBeLessThan(4_150_000);
  });

  test('returns zero distance for identical coordinates', () => {
    const service = LocationService.getInstance();

    expect(service.calculateDistance(37.7749, -122.4194, 37.7749, -122.4194)).toBe(0);
  });

  test('reports geofencing available when foreground and background permissions are granted', async () => {
    mockCheck.mockResolvedValueOnce(RESULTS.GRANTED).mockResolvedValueOnce(RESULTS.GRANTED);

    const service = LocationService.getInstance();
    const permissions = await service.checkPermissions();

    expect(permissions.location).toBe('granted');
    expect(permissions.backgroundLocation).toBe('granted');
    expect(permissions.canUseGeofencing).toBe(true);
  });

  test('gets current location successfully', async () => {
    mockGetCurrentPosition.mockImplementation((success) => {
      success({
        coords: {
          latitude: 37.7749,
          longitude: -122.4194,
        },
      } as never);
    });

    const service = LocationService.getInstance();
    const result = await service.getCurrentLocation();

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ latitude: 37.7749, longitude: -122.4194 });
    }
  });

  test('starts and stops monitoring a location reminder', async () => {
    mockCheck.mockResolvedValueOnce(RESULTS.GRANTED).mockResolvedValueOnce(RESULTS.GRANTED);

    const service = LocationService.getInstance();
    const reminderId = '01HREMINDER0000000000000001';
    const reminder = {
      id: reminderId,
      taskId: '01HTASK000000000000000001',
      type: 'location',
      geoLat: 37.7749,
      geoLng: -122.4194,
      radiusM: 100,
    } as never;

    const startResult = await service.startMonitoring(reminder);
    expect(startResult.success).toBe(true);
    expect(service.getMonitoredRegions()).toHaveLength(1);

    const stopResult = await service.stopMonitoring(reminderId as never);
    expect(stopResult.success).toBe(true);
    expect(service.getMonitoredRegions()).toHaveLength(0);
  });

  test('evicts the oldest region when monitoring exceeds the 20-region limit', async () => {
    const service = LocationService.getInstance();

    for (let index = 0; index < 21; index += 1) {
      mockCheck.mockResolvedValueOnce(RESULTS.GRANTED).mockResolvedValueOnce(RESULTS.GRANTED);

      const result = await service.startMonitoring({
        id: `01HREMINDER00000000000000${index.toString().padStart(2, '0')}`,
        taskId: `01HTASK0000000000000000${index.toString().padStart(2, '0')}`,
        type: 'location',
        geoLat: 37.7749 + index * 0.001,
        geoLng: -122.4194,
        radiusM: 100,
      } as never);

      expect(result.success).toBe(true);
    }

    const regions = service.getMonitoredRegions();
    expect(regions).toHaveLength(20);
    expect(
      regions.some((region) => region.identifier === 'reminder_01HREMINDER0000000000000000'),
    ).toBe(false);
  });
});
