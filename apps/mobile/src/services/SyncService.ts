import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../services/api';

const DEVICE_ID_STORAGE_KEY = '@dontforget:device_id';

export interface SyncData {
  lists: any[];
  tasks: any[];
  reminders: any[];
  lastSyncAt?: string;
}

export interface SyncResult {
  success: boolean;
  data?: any;
  error?: string;
}

export class SyncService {
  private static instance: SyncService;
  private authToken: string | null = null;
  /** Cached in-memory copy of the persisted device ID. */
  private deviceId: string | null = null;
  private lastSyncAt: string | null = null;

  private constructor() {}

  static getInstance(): SyncService {
    if (!SyncService.instance) {
      SyncService.instance = new SyncService();
    }
    return SyncService.instance;
  }

  setAuthToken(token: string) {
    this.authToken = token;
  }

  /**
   * Returns a stable device ID that persists across app restarts.
   * On first call it generates a new ID, writes it to AsyncStorage, and caches
   * it in memory. On subsequent calls it returns the cached value (or reads it
   * from storage if the in-memory cache was cleared).
   */
  async getDeviceId(): Promise<string> {
    // Return in-memory cache if available
    if (this.deviceId) {
      return this.deviceId;
    }

    try {
      // Try to read from persistent storage
      const stored = await AsyncStorage.getItem(DEVICE_ID_STORAGE_KEY);
      if (stored) {
        this.deviceId = stored;
        return stored;
      }

      // Generate a new ID (UUID v4-style)
      const newId = `device_${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .substring(2, 10)}`;
      await AsyncStorage.setItem(DEVICE_ID_STORAGE_KEY, newId);
      this.deviceId = newId;
      return newId;
    } catch (error) {
      // AsyncStorage unavailable (e.g., in tests) — fall back to a session-scoped ID
      if (!this.deviceId) {
        this.deviceId = `device_fallback_${Date.now().toString(36)}`;
      }
      return this.deviceId;
    }
  }

  private async makeAuthenticatedRequest(
    endpoint: string, 
    options: RequestInit = {}
  ): Promise<Response> {
    if (!this.authToken) {
      throw new Error('No auth token available');
    }

    const url = `${API_BASE_URL}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.authToken}`,
      ...options.headers,
    };

    return fetch(url, {
      ...options,
      headers,
    });
  }

  async registerDevice(): Promise<SyncResult> {
    try {
      const deviceId = await this.getDeviceId();
      const response = await this.makeAuthenticatedRequest('/auth/device', {
        method: 'POST',
        body: JSON.stringify({ deviceId }),
      });

      const result = await response.json();
      
      if (response.ok && result.success) {
        return { success: true, data: result.data };
      } else {
        return { 
          success: false, 
          error: result.message || 'Device registration failed' 
        };
      }
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Network error' 
      };
    }
  }

  async pushSync(syncData: SyncData): Promise<SyncResult> {
    try {
      const deviceId = await this.getDeviceId();
      const pushData = {
        deviceId,
        ...syncData,
        lastSyncAt: this.lastSyncAt,
      };

      const response = await this.makeAuthenticatedRequest('/sync/push', {
        method: 'POST',
        body: JSON.stringify(pushData),
      });

      const result = await response.json();
      
      if (response.ok && result.success) {
        // Update last sync time
        this.lastSyncAt = result.data.lastSyncAt;
        return { success: true, data: result.data };
      } else {
        return { 
          success: false, 
          error: result.message || 'Push sync failed' 
        };
      }
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Network error' 
      };
    }
  }

  async pullSync(since?: string): Promise<SyncResult> {
    try {
      const sinceParam = since || this.lastSyncAt;
      const queryParam = sinceParam ? `?since=${encodeURIComponent(sinceParam)}` : '';
      
      const response = await this.makeAuthenticatedRequest(
        `/sync/pull${queryParam}`
      );

      const result = await response.json();
      
      if (response.ok && result.success) {
        // Update last sync time
        this.lastSyncAt = result.data.lastSyncAt;
        return { success: true, data: result.data };
      } else {
        return { 
          success: false, 
          error: result.message || 'Pull sync failed' 
        };
      }
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Network error' 
      };
    }
  }

  async performFullSync(localData: SyncData): Promise<SyncResult> {
    try {
      // First register the device if needed
      const deviceResult = await this.registerDevice();
      if (!deviceResult.success) {
        return deviceResult;
      }

      // Push local changes to server
      const pushResult = await this.pushSync(localData);
      if (!pushResult.success) {
        return pushResult;
      }

      // Pull server changes
      const pullResult = await this.pullSync();
      if (!pullResult.success) {
        return pullResult;
      }

      return {
        success: true,
        data: {
          pushed: pushResult.data,
          pulled: pullResult.data,
          conflicts: pushResult.data?.conflicts || [],
        },
      };
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Full sync failed' 
      };
    }
  }

  // Utility methods for getting last sync time
  getLastSyncAt(): string | null {
    return this.lastSyncAt;
  }

  setLastSyncAt(timestamp: string | null) {
    this.lastSyncAt = timestamp;
  }
}