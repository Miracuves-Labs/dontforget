// Jest types are automatically included
declare global {
  // eslint-disable-next-line no-var
  var mockLocationService: any;
  var mockCalendarService: any;
  var mockVoiceService: any;
}
import 'react-native-gesture-handler/jestSetup';

// Global test utilities
globalThis.mockLocationService = {
  startMonitoring: jest.fn(() => ({ success: true })),
  stopMonitoring: jest.fn(() => ({ success: true })),
  getCurrentLocation: jest.fn(() => Promise.resolve({
    success: true,
    data: { latitude: 37.7749, longitude: -122.4194, accuracy: 10 }
  })),
  calculateDistance: jest.fn(() => 1000),
  getMonitoredRegions: jest.fn(() => []),
  clearAllRegions: jest.fn(),
  checkPermissions: jest.fn(() => Promise.resolve({
    location: 'granted',
    backgroundLocation: 'granted',
    canUseGeofencing: true
  })),
  requestPermissions: jest.fn(() => Promise.resolve({ success: true, data: { granted: true } })),
  initialize: jest.fn(() => Promise.resolve({ success: true })),
  cleanup: jest.fn(() => Promise.resolve({ success: true })),
  handleGeofenceEnter: jest.fn(() => Promise.resolve({ success: true })),
};

globalThis.mockCalendarService = {
  connectProvider: jest.fn(() => Promise.resolve({ success: true })),
  getProviders: jest.fn(() => Promise.resolve([
    { id: 'google', name: 'Google', isConnected: false },
    { id: 'microsoft', name: 'Microsoft', isConnected: false }
  ])),
  getBusyTimeSlots: jest.fn(() => Promise.resolve({ success: true, data: [] })),
  isTimeConflicting: jest.fn(() => Promise.resolve({
    success: true,
    data: { hasConflict: false, conflictingEvents: [] }
  })),
  initialize: jest.fn(() => Promise.resolve({ success: true })),
};

globalThis.mockVoiceService = {
  initialize: jest.fn(() => Promise.resolve({ success: true })),
  startListening: jest.fn(() => Promise.resolve({ success: true })),
  stopListening: jest.fn(() => Promise.resolve({ success: true })),
  setCallbacks: jest.fn(),
  getState: jest.fn(() => 'inactive'),
  getCurrentTranscript: jest.fn(() => ''),
  checkPermissions: jest.fn(() => Promise.resolve({
    microphone: 'granted',
    speechRecognition: 'granted',
    canUseVoice: true
  })),
  requestPermissions: jest.fn(() => Promise.resolve({ success: true, data: { granted: true } })),
};

// Mock react-native-mmkv
jest.mock('react-native-mmkv', () => ({
  MMKV: jest.fn(() => ({
    set: jest.fn(),
    getString: jest.fn(),
    getBoolean: jest.fn(),
    delete: jest.fn(),
    clearAll: jest.fn(),
  })),
}));

// Mock react-native-quick-sqlite
jest.mock('react-native-quick-sqlite', () => ({
  open: jest.fn(),
  execute: jest.fn(),
  executeSql: jest.fn(),
}));

// Mock react-native-geolocation-service
jest.mock('react-native-geolocation-service', () => ({
  watchPosition: jest.fn(),
  getCurrentPosition: jest.fn((success) => {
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
  }),
  clearWatch: jest.fn(),
  requestAuthorization: jest.fn(() => Promise.resolve('granted')),
}));

// Mock react-native-app-auth
jest.mock('react-native-app-auth', () => ({
  authorize: jest.fn(() => Promise.resolve({
    accessToken: 'mock-access-token',
    refreshToken: 'mock-refresh-token',
    tokenType: 'Bearer',
    scopes: ['calendar.readonly'],
  })),
  refresh: jest.fn(() => Promise.resolve({
    accessToken: 'mock-new-access-token',
    refreshToken: 'mock-new-refresh-token',
  })),
}));

// Mock react-native-keychain
jest.mock('react-native-keychain', () => ({
  setInternetCredentials: jest.fn(() => Promise.resolve(true)),
  getInternetCredentials: jest.fn(() => Promise.resolve({
    username: 'calendar_tokens',
    password: JSON.stringify({
      google: { accessToken: 'mock-token', refreshToken: 'mock-refresh' },
    }),
  })),
  resetInternetCredentials: jest.fn(() => Promise.resolve(true)),
}));

// Mock @react-native-voice/voice
jest.mock('@react-native-voice/voice', () => ({
  onSpeechStart: jest.fn(),
  onSpeechRecognized: jest.fn(),
  onSpeechEnd: jest.fn(),
  onSpeechError: jest.fn(),
  onSpeechResults: jest.fn(),
  onSpeechPartialResults: jest.fn(),
  isAvailable: jest.fn(() => Promise.resolve(true)),
  start: jest.fn(() => Promise.resolve()),
  stop: jest.fn(() => Promise.resolve()),
  destroy: jest.fn(() => Promise.resolve()),
  removeAllListeners: jest.fn(),
}));

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
  clear: jest.fn(() => Promise.resolve()),
}));
