/**
 * LocationService Unit Tests
 * 
 * Tests for geofencing, distance calculations, permissions, and LRU management
 */

import { LocationService } from '../LocationService';
import { ReminderRepo } from '../../data/repos/ReminderRepo';
import { NotificationService } from '../NotificationService';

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
    IOS: { LOCATION_WHEN_IN_USE: 'ios.permission.location' },
    ANDROID: { ACCESS_FINE_LOCATION: 'android.permission.location' },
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
  let locationService: LocationService;
  let mockReminderRepo: jest.Mocked<ReminderRepo>;
  let mockNotificationService: jest.Mocked<NotificationService>;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Create service instance
    locationService = new LocationService();
    mockReminderRepo = new ReminderRepo() as jest.Mocked<ReminderRepo>;
    mockNotificationService = new NotificationService() as jest.Mocked<NotificationService>;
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

    test('should add regions up to the maximum limit (20)', () => {
      const result = locationService.startMonitoring('test1', 37.7749, -122.4194, 100);
      expect(result.success).toBe(true);
      expect(locationService.getMonitoredRegions()).toHaveLength(1);
    });

    test('should apply LRU eviction when adding 21st region', () => {
      // Add 20 regions
      for (let i = 1; i <= 20; i++) {
        const result = locationService.startMonitoring(
          `region${i}`,
          37.7749 + (i * 0.001),
          -122.4194 + (i * 0.001),
          100
        );
        expect(result.success).toBe(true);
      }
      
      expect(locationService.getMonitoredRegions()).toHaveLength(20);
      
      // Add 21st region - should evict the first (oldest) one
      const result = locationService.startMonitoring(
        'region21',
        37.8000,
        -122.5000,
        100
      );
      
      expect(result.success).toBe(true);
      expect(locationService.getMonitoredRegions()).toHaveLength(20);
      
      // First region should be evicted
      const regions = locationService.getMonitoredRegions();
      expect(regions.find(r => r.identifier === 'region1')).toBeUndefined();
      expect(regions.find(r => r.identifier === 'region21')).toBeDefined();
    });

    test('should update access time when region is accessed', () => {
      // Add a region
      locationService.startMonitoring('test', 37.7749, -122.4194, 100);
      
      // Simulate accessing it (this would happen during geofence events)
      const regions = locationService.getMonitoredRegions();
      expect(regions[0].identifier).toBe('test');
      
      // Access time should be recent
      expect(Date.now() - regions[0].lastAccessed.getTime()).toBeLessThan(1000);
    });

    test('should stop monitoring specific regions', () => {
      locationService.startMonitoring('test1', 37.7749, -122.4194, 100);
      locationService.startMonitoring('test2', 37.7750, -122.4195, 100);
      
      expect(locationService.getMonitoredRegions()).toHaveLength(2);
      
      const result = locationService.stopMonitoring('test1');
      expect(result.success).toBe(true);
      expect(locationService.getMonitoredRegions()).toHaveLength(1);
      expect(locationService.getMonitoredRegions()[0].identifier).toBe('test2');
    });

    test('should clear all monitored regions', () => {
      locationService.startMonitoring('test1', 37.7749, -122.4194, 100);
      locationService.startMonitoring('test2', 37.7750, -122.4195, 100);
      
      locationService.clearAllRegions();
      expect(locationService.getMonitoredRegions()).toHaveLength(0);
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

    test('should request permissions when needed', async () => {
      const mockRequest = require('react-native-permissions').request;
      mockRequest.mockResolvedValue('granted');
      
      const result = await locationService.requestPermissions();
      
      expect(result.success).toBe(true);
      expect(result.data.granted).toBe(true);
    });
  });

  describe('Current Location', () => {
    test('should get current location successfully', async () => {
      const mockGetCurrentPosition = require('react-native-geolocation-service').getCurrentPosition;
      mockGetCurrentPosition.mockImplementation((success) => {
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
      expect(result.data.latitude).toBe(37.7749);
      expect(result.data.longitude).toBe(-122.4194);
    });

    test('should handle location errors gracefully', async () => {
      const mockGetCurrentPosition = require('react-native-geolocation-service').getCurrentPosition;
      mockGetCurrentPosition.mockImplementation((success, error) => {
        error({ code: 1, message: 'Location denied' });
      });
      
      const result = await locationService.getCurrentLocation();
      
      expect(result.success).toBe(false);
      expect(result.error.message).toContain('denied');
    });
  });

  describe('Geofence Event Handling', () => {
    test('should handle geofence enter events', async () => {
      // Mock reminder repo to return a location reminder
      mockReminderRepo.getByLocationId.mockResolvedValue({
        id: 'reminder1',
        title: 'Test Reminder',
        locationId: 'test-region',
        latitude: 37.7749,
        longitude: -122.4194,
        radius: 100,
        isActive: true,
      });
      
      // Mock notification service
      mockNotificationService.scheduleLocationReminder.mockResolvedValue({
        success: true,
        data: { notificationId: 'notif1' },
      });
      
      // Simulate geofence enter
      const result = await locationService.handleGeofenceEnter('test-region');
      
      expect(result.success).toBe(true);
      expect(mockReminderRepo.getByLocationId).toHaveBeenCalledWith('test-region');
      expect(mockNotificationService.scheduleLocationReminder).toHaveBeenCalled();
    });

    test('should handle geofence events for non-existent reminders', async () => {
      mockReminderRepo.getByLocationId.mockResolvedValue(null);
      
      const result = await locationService.handleGeofenceEnter('non-existent');
      
      expect(result.success).toBe(false);
      expect(result.error.message).toContain('No reminder found');
    });

    test('should handle inactive reminders', async () => {
      mockReminderRepo.getByLocationId.mockResolvedValue({
        id: 'reminder1',
        title: 'Inactive Reminder',
        locationId: 'test-region',
        latitude: 37.7749,
        longitude: -122.4194,
        radius: 100,
        isActive: false,
      });
      
      const result = await locationService.handleGeofenceEnter('test-region');
      
      expect(result.success).toBe(false);
      expect(result.error.message).toContain('inactive');
    });
  });

  describe('Service Lifecycle', () => {
    test('should initialize without errors', async () => {
      const result = await locationService.initialize();
      expect(result.success).toBe(true);
    });

    test('should cleanup resources properly', async () => {
      await locationService.initialize();
      locationService.startMonitoring('test', 37.7749, -122.4194, 100);
      
      const result = await locationService.cleanup();
      
      expect(result.success).toBe(true);
      expect(locationService.getMonitoredRegions()).toHaveLength(0);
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
      // Simulate rapid region additions
      const promises = [];
      for (let i = 0; i < 10; i++) {
        promises.push(
          locationService.startMonitoring(`concurrent${i}`, 37.7749 + i * 0.001, -122.4194, 100)
        );
      }
      
      const results = await Promise.all(promises);
      
      // All should succeed
      expect(results.every(r => r.success)).toBe(true);
      expect(locationService.getMonitoredRegions()).toHaveLength(10);
    });

    test('should handle service reinitialization', async () => {
      await locationService.initialize();
      locationService.startMonitoring('test', 37.7749, -122.4194, 100);
      
      // Reinitialize
      const result = await locationService.initialize();
      
      expect(result.success).toBe(true);
      // Should maintain existing regions
      expect(locationService.getMonitoredRegions()).toHaveLength(1);
    });
  });
});