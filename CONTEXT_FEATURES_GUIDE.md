# Context Features Implementation Guide

## Overview

The **Context Features** implementation adds three major capabilities to the "Don't Forget" app that make reminders more intelligent and contextually aware:

1. **Location-based Reminders** - Geofencing with native platform bridges
2. **Calendar Integration** - Read-only calendar access for conflict avoidance  
3. **Voice Input** - In-app speech-to-text for quick reminder creation

## Implementation Summary

### 🏗️ Architecture

All context services follow a unified architecture pattern:
- **Singleton Services** - Location, Calendar, Voice services with controlled instances
- **Permission Management** - Unified flow through `ContextPermissionManager` 
- **Graceful Degradation** - Features work independently and handle missing permissions elegantly
- **Cross-Platform** - iOS and Android implementations using native bridges
- **Secure Storage** - OAuth tokens in Keychain, settings in MMKV, cache in AsyncStorage

### 📍 Location Service (`LocationService.ts`)

**Purpose**: Provides geofencing capabilities for location-based reminders using platform-native geofencing APIs.

**Key Features**:
- **Native Geofencing**: iOS Core Location (CLCircularRegion) and Android GeofencingClient
- **LRU Management**: Monitors up to 20 regions with automatic eviction of least recently used
- **Distance Calculations**: Haversine formula for precise geographic distance calculations
- **Background Processing**: Handles geofence events even when app is backgrounded
- **Permission Handling**: Location and background location permissions with user-friendly flows

**Implementation Details**:
```typescript
// Start monitoring a location with geofencing
const result = locationService.startMonitoring(
  'home',           // identifier
  37.7749,          // latitude
  -122.4194,        // longitude  
  100               // radius in meters
);

// Handle geofence enter events (triggered by native platform)
await locationService.handleGeofenceEnter('home');
// → Looks up associated reminder → Triggers notification
```

**Dependencies**: 
- `react-native-geolocation-service` - Location access and coordinate services
- `react-native-permissions` - Permission management for location services
- Native platform geofencing (iOS Core Location / Android GeofencingClient)

### 📅 Calendar Service (`CalendarService.ts`)

**Purpose**: Read-only calendar integration with OAuth2 authentication for Google Calendar and Microsoft Graph APIs.

**Key Features**:
- **OAuth2 Integration**: Secure authentication flows for Google and Microsoft calendars
- **Conflict Detection**: Identifies scheduling conflicts with existing calendar events
- **Busy Time Fetching**: Retrieves occupied time slots from connected calendars
- **Token Management**: Secure storage and automatic refresh of authentication tokens
- **Multiple Providers**: Support for both Google Calendar and Microsoft Graph simultaneously

**Implementation Details**:
```typescript
// Connect to Google Calendar
await calendarService.connectProvider('google', {
  issuer: 'https://accounts.google.com',
  clientId: 'your-google-client-id',
  scopes: ['https://www.googleapis.com/auth/calendar.readonly'],
});

// Check for calendar conflicts
const result = await calendarService.isTimeConflicting(
  '2024-01-15T14:00:00Z',  // ISO datetime
  30                        // duration in minutes  
);
// → Returns: { hasConflict: boolean, conflictingEvents: Event[] }
```

**Dependencies**:
- `react-native-app-auth` - OAuth2 authentication flows
- `react-native-keychain` - Secure token storage
- Google Calendar API / Microsoft Graph API integration

### 🎤 Voice Service (`VoiceService.ts`)

**Purpose**: In-app speech-to-text capabilities for quick reminder creation using device speech recognition.

**Key Features**:
- **Cross-Platform Speech Recognition**: iOS SFSpeechRecognizer and Android SpeechRecognizer
- **Real-time Transcription**: Live speech-to-text with partial and final results
- **State Management**: Proper handling of listening, processing, and inactive states
- **Error Handling**: Comprehensive error reporting and recovery mechanisms  
- **Callback System**: Event-driven architecture for speech recognition events

**Implementation Details**:
```typescript
// Set up voice recognition callbacks
voiceService.setCallbacks({
  onPartialResult: (transcript) => setPartialText(transcript),
  onResult: (transcript) => handleFinalTranscript(transcript),
  onError: (error) => showErrorMessage(error),
});

// Start listening for speech
await voiceService.startListening();
// → User speaks → Real-time transcription → Final result
```

**Dependencies**:
- `@react-native-voice/voice` - Speech recognition service
- `react-native-permissions` - Microphone and speech recognition permissions

### 🔐 Permission Manager (`ContextPermissionManager.ts`)

**Purpose**: Unified permission management system for all context features with graceful degradation.

**Key Features**:
- **Unified Flow**: Single interface for checking and requesting all context-related permissions
- **Feature Detection**: Determines which context features are available based on permissions
- **Onboarding Support**: Guided permission request flows with explanations
- **Settings Integration**: Caches permission states for performance
- **Graceful Degradation**: App remains functional even when permissions are denied

**Implementation Details**:
```typescript
// Check all context permissions at once
const permissions = await contextPermissionManager.checkAllPermissions();
// Returns: { location, calendar, voice } permission states

// Request permissions for specific feature
const result = await contextPermissionManager.requestFeaturePermissions('location', {
  showRationale: true,
  onboardingFlow: true
});
```

### 🧠 Smart Scheduling (`CalendarConflictService.ts`)

**Purpose**: Intelligent scheduling that automatically detects and resolves calendar conflicts.

**Key Features**:
- **Conflict Detection**: Advanced algorithms to identify scheduling conflicts
- **Alternative Time Generation**: Suggests alternative times when conflicts are detected
- **Smart Algorithms**: Multiple strategies for finding optimal reminder times
- **Timezone Awareness**: Proper handling of timezone differences
- **Quiet Hours Respect**: Avoids scheduling during user-defined quiet periods

**Implementation Details**:
```typescript
// Smart scheduling with conflict avoidance
const result = await calendarConflictService.checkAndSuggestTime(
  '2024-01-15T14:00:00Z',  // requested time
  15,                       // duration in minutes
  {
    avoidConflicts: true,
    respectQuietHours: true,
    timezone: 'America/New_York'
  }
);
// → Returns optimized time or alternative suggestions
```

## User Interface Components

### 📱 Location Picker Screen (`LocationPickerScreen.tsx`)

**Purpose**: User interface for creating and managing location-based reminders.

**Features**:
- **Current Location Detection**: Get user's current GPS coordinates
- **Manual Coordinate Input**: Allow precise latitude/longitude entry
- **Radius Selection**: Configurable geofence radius (50m - 1km)
- **Active Region Display**: Shows currently monitored geofences
- **Permission Prompts**: In-context permission requests with explanations

### 🎙️ Voice Input Integration (`AddQuickScreen.tsx` enhancements)

**Purpose**: Voice input capabilities integrated into the quick add reminder flow.

**Features**:
- **Voice Recording Button**: Dedicated microphone button with visual states
- **Real-time Transcription**: Live display of speech-to-text conversion
- **NLP Integration**: Seamless connection to existing natural language processing
- **Error Handling**: User-friendly error messages and recovery options
- **Accessibility**: Voice input as alternative input method

### 🧪 Test Suite (`ContextFeatureTestScreen.tsx`)

**Purpose**: Comprehensive testing interface for all context features.

**Features**:
- **Live Testing**: Real-time testing of location, calendar, and voice services
- **Permission Validation**: Check and verify all required permissions
- **Performance Metrics**: Measure response times and service performance
- **Integration Testing**: End-to-end testing of combined features
- **Error Simulation**: Test error handling and edge cases

## Privacy & Security

### 🔒 Data Protection

- **Location Data**: GPS coordinates processed locally, geofences handled by OS
- **Calendar Access**: Read-only permissions, no calendar modification capabilities
- **Voice Data**: Speech processing happens on-device, no audio stored
- **Token Security**: OAuth tokens encrypted in iOS Keychain / Android Keystore
- **Minimal Permissions**: Request only necessary permissions for functionality

### 🛡️ Permission Transparency

- **Clear Explanations**: Users understand why each permission is needed
- **Granular Control**: Users can enable/disable individual context features
- **No Forced Permissions**: App remains functional without context features
- **Privacy First**: No data collection beyond necessary functionality

## Testing Strategy

### 🧪 Comprehensive Test Coverage

1. **Unit Tests** (`ContextServicesIntegration.test.ts`):
   - Distance calculation accuracy (SF to NYC: ~4129km)
   - Geofence LRU management (20 region limit with proper eviction)
   - Calendar conflict detection (overlapping time slot identification)
   - Voice state management (inactive → listening → processing flows)

2. **Integration Tests**:
   - Location + Calendar conflict avoidance
   - Voice → NLP → Reminder creation pipeline
   - Permission flows across all services
   - Performance validation (operations < 1000ms)

3. **Real Device Testing**:
   - Actual geofence triggers on iOS/Android
   - OAuth flows with real Google/Microsoft accounts
   - Speech recognition accuracy across different accents/languages
   - Background processing and notification delivery

### ⚡ Performance Targets

- **Location Distance Calculations**: < 1ms per calculation
- **Calendar Conflict Detection**: < 300ms for 48-hour window
- **Voice Recognition Startup**: < 500ms to begin listening
- **Permission Checks**: < 100ms for all context permissions
- **Memory Usage**: < 50MB additional RAM for all context services

## Deployment Considerations

### 📋 Prerequisites

1. **API Credentials**:
   - Google Calendar API credentials (OAuth2 client ID)
   - Microsoft Graph API registration (Azure AD app)
   - Configure redirect URLs for mobile OAuth flows

2. **Platform Capabilities**:
   - iOS: Core Location framework, Speech framework
   - Android: Location Services, Speech Recognition service
   - Both: Network access for OAuth and calendar APIs

3. **Permissions Configuration**:
   - Update iOS `Info.plist` with location/speech usage descriptions
   - Update Android `AndroidManifest.xml` with location/microphone permissions
   - Configure OAuth redirect schemes in platform manifests

### 🚀 Rollout Strategy

1. **Gradual Feature Enablement**:
   - Phase 1: Location geofencing (most stable)
   - Phase 2: Voice input (device-dependent)  
   - Phase 3: Calendar integration (requires OAuth setup)

2. **Fallback Mechanisms**:
   - Location: Manual coordinate entry if GPS unavailable
   - Calendar: Time-based reminders without conflict detection
   - Voice: Traditional text input remains primary interface

3. **Monitoring & Analytics**:
   - Track permission grant rates by feature
   - Monitor geofence accuracy and battery impact
   - Measure voice recognition success rates
   - Calendar integration usage patterns

## Future Enhancements

### 🔮 Potential Improvements

1. **Advanced Location Features**:
   - Indoor positioning with beacon support
   - Transit-based reminders (subway stops, bus routes)
   - Weather-aware location reminders

2. **Enhanced Calendar Integration**:
   - Write permissions for automatic calendar event creation
   - Meeting preparation reminders based on calendar analysis
   - Travel time calculations using calendar locations

3. **Improved Voice Capabilities**:
   - Multi-language speech recognition
   - Custom wake words for hands-free activation
   - Voice command shortcuts for common reminder types

4. **Smart Context Learning**:
   - Machine learning for optimal reminder timing
   - Location pattern recognition for predictive reminders
   - Calendar habit analysis for better conflict avoidance

---

## Quick Reference

### 🔧 Service Instances

```typescript
// Access singleton service instances
import { locationService } from '../services/LocationService';
import { calendarService } from '../services/CalendarService';
import { voiceService } from '../services/VoiceService';
import { contextPermissionManager } from '../services/ContextPermissionManager';
import { calendarConflictService } from '../services/CalendarConflictService';
```

### 📱 Navigation Integration

```typescript
// Navigate to context feature screens
navigation.navigate('LocationPicker', { taskId: 'task-123' });
navigation.navigate('ContextFeatureTest');
```

### 🧪 Testing Access

Available through Dev Store screen → "🧪 Context Feature Tests" button for comprehensive testing of all context features.

---

*This implementation provides a solid foundation for context-aware reminders while maintaining user privacy, system performance, and graceful degradation when permissions are unavailable.*