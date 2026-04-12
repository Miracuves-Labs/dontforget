/**
 * LocationService Unit Tests
 *
 * Tests for geofencing, distance calculations, permissions, and region management.
 * All tests target the public API of the singleton LocationService.
 */

import { LocationService } from '../LocationService';
import type { Reminder } from '@dontforget/shared';

// Mock dependencies
jest.mock('../../data/repos/ReminderRepo');
jest.mock('../NotificationService');
jest.mock('react-native-geolocation-service', () => ({
  watchPosition: jest.fn(),
  getCurrentPosition: jest.fn(),
  clearWatch: jest.fn(),
  requestAuthorization: jest.fn(),
}));
jest.mock('react-native-permissions', () => ({
  PERMISSIONS: {
    IOS: {
      LOCATION_WHEN_IN_USE: 'ios.permission.location',
      LOCATION_ALWAYS: 'ios.permission.location.always',
    },
    ANDROID: {
      ACCESS_FINE_LOCATION: 'android.permission.location',
      ACCESS_BACKGROUND_LOCATION: 'android.permission.location.background',
    },
  },
  RESULTS: {
    GRANTED: 'granted',
    DENIED: 'denied',
    BLOCKED: 'blocked',
    UNAVAILABLE: 'unavailable',
  },
  check: jest.fn(),
  request: jest.fn(),
}));

/**
 * Helper to create a valid location Reminder object for tests.
 */
function makeLocationReminder(overrides: Partial<Reminder> = {}): Reminder {
  return {
    id: '01HTEST000000000000000001' as any,
    taskId: '01HTEST000000000000000002' as any,
    type: 'location',
    whenTs: new Date().toISOString(),
    geoLat: 37.7749,
    geoLng: -122.4194,
    radiusM: 100,
    nextFireTs: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('LocationService', () => {
  let locationService: LocationService;

  beforeEach(() => {
    jest.clearAllMocks();
    // Use the singleton — private constructor cannot be called with `new`
    locationService = LocationService.getInstance();
  });

  describe('Distance Calculations', () => {
    test('should calculate distance between two coordinates accurately', () => {
      // San Francisco to New York
      const sfLat = 37.7749;
      const sfLng = -122.4194;
      const nyLat = 40.7128;
      const nyLng = -74.0060;

      const distance = locationService.calculateDistance(sfLat, sfLng, nyLat, nyLng);

      // Expected distance is approximately 4129 km
      expect(distance).toBeGreaterThan(4100000); // 4100 km
      expect(distance).toBeLessThan(4150000); // 4150 km
    });

    test('should return zero for identical coordinates', () => {
      const lat = 37.7749;
      const lng = -122.4194;

      const distance = locationService.calculateDistance(lat, lng, lat, lng);

      expect(distance).toBe(0);
    });

    test('should handle edge cases (poles, equator)', () => {
      // North Pole to South Pole
      const northPole = locationService.calculateDistance(90, 0, -90, 0);
      const expectedPoleDistance = 20003931; // Half Earth's circumference

      expect(northPole).toBeCloseTo(expectedPoleDistance, -3); // Within 1000m

      // Points on equator
      const equatorDistance = locationService.calculateDistance(0, 0, 0, 90);
      const expectedEquatorDistance = 10018754; // Quarter Earth's circumference

      expect(equatorDistance).toBeCloseTo(expectedEquatorDistance, -3);
    });
  });

  describe('Geofence Region Management', () => {
    test('should start with empty monitored regions', () => {
      const regions = locationService.getMonitoredRegions();
      expect(regions).toHaveLength(0);
    });

    test('should add a region via startMonitoring with a Reminder', async () => {
      const reminder = makeLocationReminder({
        id: '01HTEST000000000000000010' as any,
      });

      const result = await locationService.startMonitoring(reminder);
      expect(result.success).toBe(true);
      expect(locationService.getMonitoredRegions()).toHaveLength(1);
    });

    test('should reject non-location reminders', async () => {
      const timeReminder: Reminder = {
        id: '01HTEST000000000000000020' as any,
        taskId: '01HTEST000000000000000002' as any,
        type: 'time',
        whenTs: new Date().toISOString(),
        nextFireTs: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const result = await locationService.startMonitoring(timeReminder);
      expect(result.success).toBe(false);
    });

    test('should apply LRU eviction when adding 21st region', async () => {
      // Add 20 regions
      for (let i = 1; i <= 20; i++) {
        const reminder = makeLocationReminder({
          id: `01HTEST${String(i).padStart(14, '0')}` as any,
          geoLat: 37.7749 + i * 0.001,
          geoLng: -122.4194 + i * 0.001,
        });
        const result = await locationService.startMonitoring(reminder);
        expect(result.success).toBe(true);
      }

      expect(locationService.getMonitoredRegions()).toHaveLength(20);

      // Add 21st region — should evict the oldest
      const reminder21 = makeLocationReminder({
        id: '01HTEST000000000000000021' as any,
        geoLat: 37.8000,
        geoLng: -122.5000,
      });

      const result = await locationService.startMonitoring(reminder21);
      expect(result.success).toBe(true);
      expect(locationService.getMonitoredRegions()).toHaveLength(20);

      // First region should be evicted
      const regions = locationService.getMonitoredRegions();
      const firstId = `reminder_01HTEST${'1'.padStart(14, '0')}`;
      expect(regions.find(r => r.identifier === firstId)).toBeUndefined();
      expect(regions.find(r => r.identifier === 'reminder_01HTEST000000000000000021')).toBeDefined();
    });

    test('should stop monitoring specific regions', async () => {
      const reminder1 = makeLocationReminder({
        id: '01HTEST000000000000000030' as any,
        geoLat: 37.7749,
        geoLng: -122.4194,
      });
      const reminder2 = makeLocationReminder({
        id: '01HTEST000000000000000031' as any,
        geoLat: 37.7750,
        geoLng: -122.4195,
      });

      await locationService.startMonitoring(reminder1);
      await locationService.startMonitoring(reminder2);

      expect(locationService.getMonitoredRegions()).toHaveLength(2);

      const result = await locationService.stopMonitoring(reminder1.id);
      expect(result.success).toBe(true);
      expect(locationService.getMonitoredRegions()).toHaveLength(1);

      const remaining = locationService.getMonitoredRegions();
      expect(remaining[0].identifier).toBe(`reminder_${reminder2.id}`);
    });

    test('monitored regions should have correct shape', async () => {
      const reminder = makeLocationReminder({
        id: '01HTEST000000000000000040' as any,
        geoLat: 37.7749,
        geoLng: -122.4194,
        radiusM: 200,
      });

      await locationService.startMonitoring(reminder);

      const regions = locationService.getMonitoredRegions();
      expect(regions).toHaveLength(1);

      const region = regions[0];
      expect(region.id).toBe(reminder.id);
      expect(region.latitude).toBe(37.7749);
      expect(region.longitude).toBe(-122.4194);
      expect(region.radius).toBe(200);
      expect(region.identifier).toBe(`reminder_${reminder.id}`);
      expect(region.isActive).toBe(true);
    });
  });

  describe('Permission Handling', () => {
    test('should check location permissions correctly', async () => {
      const mockCheck = require('react-native-permissions').check;
      mockCheck.mockResolvedValue('granted');

      const permissions = await locationService.checkPermissions();

      expect(permissions.location).toBe('granted');
      expect(permissions.canUseGeofencing).toBe(true);
    });

    test('should handle denied permissions gracefully', async () => {
      const mockCheck = require('react-native-permissions').check;
      mockCheck.mockResolvedValue('denied');

      const permissions = await locationService.checkPermissions();

      expect(permissions.location).toBe('denied');
      expect(permissions.canUseGeofencing).toBe(false);
    });

    test('should request permissions and return status', async () => {
      const mockRequest = require('react-native-permissions').request;
      const mockCheck = require('react-native-permissions').check;
      mockRequest.mockResolvedValue('granted');
      mockCheck.mockResolvedValue('granted');

      const result = await locationService.requestPermissions();

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.location).toBe('granted');
      }
    });
  });

  describe('Current Location', () => {
    test('should get current location successfully', async () => {
      const mockGetCurrentPosition = require('react-native-geolocation-service').getCurrentPosition;
      mockGetCurrentPosition.mockImplementation((success: any) => {
        success({
          coords: {
            latitude: 37.7749,
            longitude: -122.4194,
            accuracy: 10,
            altitude: null,
            altitudeAccuracy: null,
            heading: null,
            speed: null,
          },
          timestamp: Date.now(),
        });
      });

      const result = await locationService.getCurrentLocation();

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.latitude).toBe(37.7749);
        expect(result.data.longitude).toBe(-122.4194);
      }
    });

    test('should handle location errors gracefully', async () => {
      const mockGetCurrentPosition = require('react-native-geolocation-service').getCurrentPosition;
      mockGetCurrentPosition.mockImplementation((success: any, errCb: any) => {
        errCb({ code: 1, message: 'Location denied' });
      });

      const result = await locationService.getCurrentLocation();

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toContain('Failed to get current location');
      }
    });
  });

  describe('Geofence Event Handling', () => {
    test('should handle geofence enter events without throwing', async () => {
      // handleGeofenceEnter returns Promise<void>, not Result
      await expect(
        locationService.handleGeofenceEnter('reminder_01HTEST000000000000000001')
      ).resolves.not.toThrow();
    });

    test('should handle geofence events for non-existent reminders', async () => {
      // Even with a non-existent reminder, handleGeofenceEnter catches errors internally
      await expect(
        locationService.handleGeofenceEnter('reminder_nonexistent')
      ).resolves.not.toThrow();
    });
  });

  describe('Service Lifecycle', () => {
    test('should initialize without errors', async () => {
      // Mock permissions so initialize doesn't bail early
      const mockCheck = require('react-native-permissions').check;
      mockCheck.mockResolvedValue('granted');

      const result = await locationService.initialize();
      expect(result.success).toBe(true);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    test('should handle invalid coordinates gracefully', () => {
      const invalidLat = 91; // Invalid latitude
      const validLng = -122.4194;

      expect(() => {
        locationService.calculateDistance(invalidLat, validLng, 37.7749, -122.4194);
      }).not.toThrow(); // Should not crash, but may return unexpected results
    });

    test('should handle concurrent region operations', async () => {
      const mockCheck = require('react-native-permissions').check;
      mockCheck.mockResolvedValue('granted');

      // Simulate rapid region additions
      const promises = [];
      for (let i = 0; i < 10; i++) {
        const reminder = makeLocationReminder({
          id: `01HTEST${String(i).padStart(14, '0')}` as any,
          geoLat: 37.7749 + i * 0.001,
          geoLng: -122.4194,
        });
        promises.push(locationService.startMonitoring(reminder));
      }

      const results = await Promise.all(promises);

      // All should succeed
      expect(results.every(r => r.success)).toBe(true);
      expect(locationService.getMonitoredRegions()).toHaveLength(10);
    });

    test('should handle service reinitialization', async () => {
      const mockCheck = require('react-native-permissions').check;
      mockCheck.mockResolvedValue('granted');

      await locationService.initialize();

      const reminder = makeLocationReminder({
        id: '01HTEST000000000000000099' as any,
      });
      await locationService.startMonitoring(reminder);

      // Reinitialize — idempotent, should return success
      const result = await locationService.initialize();
      expect(result.success).toBe(true);
    });
  });
});
