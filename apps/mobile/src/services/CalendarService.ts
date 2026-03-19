/**
 * CalendarService - Read-only calendar integration for conflict avoidance
 * 
 * Features:
 * - OAuth2 authentication with Google Calendar and Microsoft Graph
 * - Secure token storage using react-native-keychain
 * - Fetch busy time slots for next 48 hours
 * - Conflict detection with existing calendar events
 * - Automatic time suggestions to avoid conflicts
 */

import { authorize, refresh } from 'react-native-app-auth';
import type { AuthConfiguration, AuthorizeResult, RefreshResult } from 'react-native-app-auth';
import * as Keychain from 'react-native-keychain';
import AsyncStorage from '@react-native-async-storage/async-storage';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import type { Result, ISODateTime } from '@dontforget/shared';
import { success, error, DatabaseError } from '@dontforget/shared';
import { settingsStore } from '../data/SettingsStore';

dayjs.extend(utc);
dayjs.extend(timezone);

export interface CalendarProvider {
  id: 'google' | 'microsoft';
  name: string;
  isConnected: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  startTime: ISODateTime;
  endTime: ISODateTime;
  isAllDay: boolean;
}

export interface BusyTimeSlot {
  startTime: ISODateTime;
  endTime: ISODateTime;
  source: 'google' | 'microsoft';
  eventTitle?: string;
}

export interface ConflictDetectionResult {
  hasConflict: boolean;
  conflictingEvents: CalendarEvent[];
  suggestedTimes?: ISODateTime[];
}

// OAuth configurations
const GOOGLE_CONFIG: AuthConfiguration = {
  issuer: 'https://accounts.google.com',
  clientId: 'YOUR_GOOGLE_CLIENT_ID', // Replace with actual client ID
  redirectUrl: 'com.dontforget://oauth/google',
  scopes: ['https://www.googleapis.com/auth/calendar.readonly'],
  additionalParameters: {
    access_type: 'offline',
    prompt: 'consent',
  },
};

const MICROSOFT_CONFIG: AuthConfiguration = {
  issuer: 'https://login.microsoftonline.com/common/v2.0',
  clientId: 'YOUR_MICROSOFT_CLIENT_ID', // Replace with actual client ID
  redirectUrl: 'com.dontforget://oauth/microsoft',
  scopes: ['https://graph.microsoft.com/Calendars.Read'],
};

const KEYCHAIN_SERVICE = 'DontForgetCalendar';
const CACHE_DURATION_HOURS = 1; // Cache busy slots for 1 hour

export class CalendarService {
  private static instance: CalendarService | null = null;
  private busyTimeCache: Map<string, { data: BusyTimeSlot[]; timestamp: number }> = new Map();

  private constructor() {}

  public static getInstance(): CalendarService {
    if (!CalendarService.instance) {
      CalendarService.instance = new CalendarService();
    }
    return CalendarService.instance;
  }

  /**
   * Get available calendar providers
   */
  public async getProviders(): Promise<CalendarProvider[]> {
    const providers: CalendarProvider[] = [
      {
        id: 'google',
        name: 'Google Calendar',
        isConnected: await this.isProviderConnected('google'),
      },
      {
        id: 'microsoft',
        name: 'Microsoft Calendar',
        isConnected: await this.isProviderConnected('microsoft'),
      },
    ];

    return providers;
  }

  /**
   * Connect to a calendar provider
   */
  public async connectProvider(providerId: 'google' | 'microsoft'): Promise<Result<void>> {
    try {
      console.log(`📅 Connecting to ${providerId} calendar...`);

      const config = providerId === 'google' ? GOOGLE_CONFIG : MICROSOFT_CONFIG;
      const authResult = await authorize(config);

      if (authResult.accessToken) {
        // Store tokens securely
        await this.storeTokens(providerId, authResult);
        console.log(`✅ Successfully connected to ${providerId} calendar`);
        return success(undefined);
      } else {
        return error(new DatabaseError('Failed to obtain access token'));
      }
    } catch (err) {
      console.error(`Failed to connect to ${providerId} calendar:`, err);
      return error(new DatabaseError(`Failed to connect to ${providerId} calendar`, err as Error));
    }
  }

  /**
   * Disconnect from a calendar provider
   */
  public async disconnectProvider(providerId: 'google' | 'microsoft'): Promise<Result<void>> {
    try {
      // Remove stored tokens
      try {
        // Use setInternetCredentials with empty values to effectively delete
        await Keychain.setInternetCredentials(`${KEYCHAIN_SERVICE}_${providerId}`, '', '');
      } catch {
        // Ignore errors if credentials don't exist
      }
      await AsyncStorage.removeItem(`calendar_refresh_token_${providerId}`);
      
      // Clear cache for this provider
      this.clearCacheForProvider(providerId);
      
      console.log(`📅 Disconnected from ${providerId} calendar`);
      return success(undefined);
    } catch (err) {
      console.error(`Failed to disconnect from ${providerId} calendar:`, err);
      return error(new DatabaseError(`Failed to disconnect from ${providerId} calendar`, err as Error));
    }
  }

  /**
   * Check if a time conflicts with existing calendar events
   */
  public async isTimeConflicting(
    dateTime: ISODateTime,
    durationMinutes: number = 15
  ): Promise<Result<ConflictDetectionResult>> {
    try {
      const busySlots = await this.getBusyTimeSlots();
      if (!busySlots.success) {
        return busySlots as Result<ConflictDetectionResult>;
      }

      const startTime = dayjs(dateTime);
      const endTime = startTime.add(durationMinutes, 'minutes');
      
      // Find conflicting events
      const conflictingEvents: CalendarEvent[] = [];
      const conflicts = busySlots.data.filter(slot => {
        const slotStart = dayjs(slot.startTime);
        const slotEnd = dayjs(slot.endTime);
        
        // Check for overlap
        return (
          (startTime.isBefore(slotEnd) && endTime.isAfter(slotStart)) ||
          (startTime.isSame(slotStart) || endTime.isSame(slotEnd))
        );
      });

      // Convert busy slots to calendar events for response
      conflicts.forEach(slot => {
        conflictingEvents.push({
          id: `${slot.source}_${slot.startTime}`,
          title: slot.eventTitle || 'Busy',
          startTime: slot.startTime,
          endTime: slot.endTime,
          isAllDay: false,
        });
      });

      const hasConflict = conflictingEvents.length > 0;
      let suggestedTimes: ISODateTime[] = [];

      // If there's a conflict, suggest alternative times
      if (hasConflict) {
        suggestedTimes = await this.findAlternativeTimes(dateTime, durationMinutes, busySlots.data);
      }

      return success({
        hasConflict,
        conflictingEvents,
        ...(suggestedTimes.length > 0 && { suggestedTimes }),
      });
    } catch (err) {
      console.error('Failed to check time conflicts:', err);
      return error(new DatabaseError('Failed to check time conflicts', err as Error));
    }
  }

  /**
   * Get busy time slots for next 48 hours
   */
  public async getBusyTimeSlots(): Promise<Result<BusyTimeSlot[]>> {
    try {
      const cacheKey = 'busy_slots_48h';
      const cached = this.busyTimeCache.get(cacheKey);
      
      // Return cached data if still valid
      if (cached && Date.now() - cached.timestamp < CACHE_DURATION_HOURS * 60 * 60 * 1000) {
        return success(cached.data);
      }

      const allBusySlots: BusyTimeSlot[] = [];
      const userTz = settingsStore.getTimezone();
      const now = dayjs().tz(userTz);
      const endTime = now.add(48, 'hours');

      // Fetch from Google Calendar
      if (await this.isProviderConnected('google')) {
        const googleSlots = await this.fetchGoogleBusySlots(now.toISOString() as ISODateTime, endTime.toISOString() as ISODateTime);
        if (googleSlots.success) {
          allBusySlots.push(...googleSlots.data);
        }
      }

      // Fetch from Microsoft Calendar
      if (await this.isProviderConnected('microsoft')) {
        const microsoftSlots = await this.fetchMicrosoftBusySlots(now.toISOString() as ISODateTime, endTime.toISOString() as ISODateTime);
        if (microsoftSlots.success) {
          allBusySlots.push(...microsoftSlots.data);
        }
      }

      // Sort by start time
      allBusySlots.sort((a, b) => dayjs(a.startTime).valueOf() - dayjs(b.startTime).valueOf());

      // Cache the results
      this.busyTimeCache.set(cacheKey, {
        data: allBusySlots,
        timestamp: Date.now(),
      });

      return success(allBusySlots);
    } catch (err) {
      console.error('Failed to get busy time slots:', err);
      return error(new DatabaseError('Failed to get busy time slots', err as Error));
    }
  }

  /**
   * Clear calendar cache
   */
  public clearCache(): void {
    this.busyTimeCache.clear();
    console.log('📅 Calendar cache cleared');
  }

  // Private methods

  private async isProviderConnected(providerId: 'google' | 'microsoft'): Promise<boolean> {
    try {
      const credentials = await Keychain.getInternetCredentials(`${KEYCHAIN_SERVICE}_${providerId}`);
      return credentials !== false;
    } catch {
      return false;
    }
  }

  private async storeTokens(providerId: 'google' | 'microsoft', authResult: AuthorizeResult | RefreshResult): Promise<void> {
    // Store access token in keychain (more secure)
    await Keychain.setInternetCredentials(
      `${KEYCHAIN_SERVICE}_${providerId}`,
      'accessToken',
      authResult.accessToken
    );

    // Store refresh token in AsyncStorage (less sensitive)
    if (authResult.refreshToken) {
      await AsyncStorage.setItem(`calendar_refresh_token_${providerId}`, authResult.refreshToken);
    }

    // Store expiry info
    if (authResult.accessTokenExpirationDate) {
      await AsyncStorage.setItem(`calendar_token_expiry_${providerId}`, authResult.accessTokenExpirationDate);
    }
  }

  private async getValidAccessToken(providerId: 'google' | 'microsoft'): Promise<string | null> {
    try {
      // Check if token is expired
      const expiryStr = await AsyncStorage.getItem(`calendar_token_expiry_${providerId}`);
      if (expiryStr) {
        const expiry = new Date(expiryStr);
        if (expiry <= new Date()) {
          // Token expired, try to refresh
          await this.refreshToken(providerId);
        }
      }

      // Get current access token
      const credentials = await Keychain.getInternetCredentials(`${KEYCHAIN_SERVICE}_${providerId}`);
      if (credentials) {
        return credentials.password;
      }

      return null;
    } catch (err) {
      console.error(`Failed to get valid access token for ${providerId}:`, err);
      return null;
    }
  }

  private async refreshToken(providerId: 'google' | 'microsoft'): Promise<void> {
    try {
      const refreshToken = await AsyncStorage.getItem(`calendar_refresh_token_${providerId}`);
      if (!refreshToken) {
        throw new Error('No refresh token available');
      }

      const config = providerId === 'google' ? GOOGLE_CONFIG : MICROSOFT_CONFIG;
      const refreshResult = await refresh(config, {
        refreshToken,
      });

      // Store new tokens
      await this.storeTokens(providerId, refreshResult);
    } catch (err) {
      console.error(`Failed to refresh token for ${providerId}:`, err);
      // If refresh fails, disconnect the provider
      await this.disconnectProvider(providerId);
      throw err;
    }
  }

  private async fetchGoogleBusySlots(startTime: ISODateTime, endTime: ISODateTime): Promise<Result<BusyTimeSlot[]>> {
    try {
      const accessToken = await this.getValidAccessToken('google');
      if (!accessToken) {
        return error(new DatabaseError('No valid Google access token'));
      }

      // Fetch events from Google Calendar API
      const response = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(startTime)}&timeMax=${encodeURIComponent(endTime)}&singleEvents=true&orderBy=startTime`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Google Calendar API error: ${response.status}`);
      }

      const data = await response.json();
      const busySlots: BusyTimeSlot[] = [];

      if (data.items) {
        data.items.forEach((event: any) => {
          if (event.start && event.end && event.status !== 'cancelled') {
            // Skip all-day events
            if (!event.start.dateTime || !event.end.dateTime) {
              return;
            }

            busySlots.push({
              startTime: event.start.dateTime as ISODateTime,
              endTime: event.end.dateTime as ISODateTime,
              source: 'google',
              eventTitle: event.summary || 'Busy',
            });
          }
        });
      }

      return success(busySlots);
    } catch (err) {
      console.error('Failed to fetch Google busy slots:', err);
      return error(new DatabaseError('Failed to fetch Google busy slots', err as Error));
    }
  }

  private async fetchMicrosoftBusySlots(startTime: ISODateTime, endTime: ISODateTime): Promise<Result<BusyTimeSlot[]>> {
    try {
      const accessToken = await this.getValidAccessToken('microsoft');
      if (!accessToken) {
        return error(new DatabaseError('No valid Microsoft access token'));
      }

      // Fetch events from Microsoft Graph API
      const response = await fetch(
        `https://graph.microsoft.com/v1.0/me/events?$filter=start/dateTime ge '${startTime}' and end/dateTime le '${endTime}'&$orderby=start/dateTime`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Microsoft Graph API error: ${response.status}`);
      }

      const data = await response.json();
      const busySlots: BusyTimeSlot[] = [];

      if (data.value) {
        data.value.forEach((event: any) => {
          if (event.start && event.end && !event.isAllDay && !event.isCancelled) {
            busySlots.push({
              startTime: event.start.dateTime as ISODateTime,
              endTime: event.end.dateTime as ISODateTime,
              source: 'microsoft',
              eventTitle: event.subject || 'Busy',
            });
          }
        });
      }

      return success(busySlots);
    } catch (err) {
      console.error('Failed to fetch Microsoft busy slots:', err);
      return error(new DatabaseError('Failed to fetch Microsoft busy slots', err as Error));
    }
  }

  private async findAlternativeTimes(
    originalTime: ISODateTime,
    durationMinutes: number,
    busySlots: BusyTimeSlot[]
  ): Promise<ISODateTime[]> {
    const suggestions: ISODateTime[] = [];
    const originalDayjs = dayjs(originalTime);
    const userTz = settingsStore.getTimezone();

    // Search for alternatives within the same day first
    const dayStart = originalDayjs.startOf('day').hour(9); // Start at 9 AM
    const dayEnd = originalDayjs.startOf('day').hour(18); // End at 6 PM

    // Create 15-minute time slots throughout the day
    let current = dayStart;
    while (current.isBefore(dayEnd)) {
      const slotEnd = current.add(durationMinutes, 'minutes');
      
      // Check if this slot conflicts with any busy time
      const hasConflict = busySlots.some(slot => {
        const slotStart = dayjs(slot.startTime);
        const slotEndTime = dayjs(slot.endTime);
        return (
          (current.isBefore(slotEndTime) && slotEnd.isAfter(slotStart)) ||
          current.isSame(slotStart) ||
          slotEnd.isSame(slotEndTime)
        );
      });

      if (!hasConflict) {
        suggestions.push(current.toISOString() as ISODateTime);
        
        // Limit to 3 suggestions
        if (suggestions.length >= 3) {
          break;
        }
      }

      current = current.add(15, 'minutes');
    }

    return suggestions;
  }

  private clearCacheForProvider(providerId: 'google' | 'microsoft'): void {
    // Clear cache entries related to this provider
    for (const [key, value] of this.busyTimeCache.entries()) {
      const hasProviderData = value.data.some(slot => slot.source === providerId);
      if (hasProviderData) {
        this.busyTimeCache.delete(key);
      }
    }
  }
}

// Export singleton instance
export const calendarService = CalendarService.getInstance();