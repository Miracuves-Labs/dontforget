# Launch Assets and App Configuration

This document outlines the launch assets and configuration required for the DontForget app deployment.

## App Icons

### iOS Icons Required
- App Store: 1024x1024px (app-store-icon.png)
- iPhone: 
  - 180x180px (icon-60@3x.png)
  - 120x120px (icon-60@2x.png)
- iPad:
  - 152x152px (icon-76@2x.png)
  - 76x76px (icon-76.png)
- Settings:
  - 87x87px (icon-29@3x.png)
  - 58x58px (icon-29@2x.png)
  - 29x29px (icon-29.png)
- Spotlight:
  - 120x120px (icon-40@3x.png)
  - 80x80px (icon-40@2x.png)
  - 40x40px (icon-40.png)

### Android Icons Required
- launcher_icon.png: 192x192px
- launcher_icon_foreground.png: 432x432px (with 108px safe zone)
- launcher_icon_background.png: 432x432px
- Round icon: 192x192px
- Adaptive icon: 432x432px

## Splash Screen

### iOS Launch Screen
- LaunchScreen.storyboard (configured in Xcode)
- Background color: #FFFFFF or brand color
- Logo: Centered, appropriate size for all screen sizes

### Android Splash Screen
- splash_screen.xml
- Background color matching brand
- Logo drawable

## App Store Assets

### Screenshots Required

#### iPhone Screenshots (6.7" Display)
- 1290x2796px (Portrait)
- 2796x1290px (Landscape) - if app supports landscape

#### iPhone Screenshots (6.5" Display)
- 1242x2688px (Portrait)
- 2688x1242px (Landscape) - if app supports landscape

#### iPhone Screenshots (5.5" Display)
- 1242x2208px (Portrait)
- 2208x1242px (Landscape) - if app supports landscape

#### iPad Screenshots
- 2048x2732px (Portrait)
- 2732x2048px (Landscape)

### App Store Connect Assets
- App Preview (Video): Up to 30 seconds, .mov, .mp4, or .m4v
- App Icon: 1024x1024px

## Google Play Store Assets

### Feature Graphic
- 1024x500px
- Showcases app features and branding

### Screenshots
- Phone: 320dp minimum width, 3840dp maximum
- 7-inch Tablet: 1024dp minimum width
- 10-inch Tablet: 1024dp minimum width

### App Icon
- 512x512px
- PNG format

## Configuration Files

### iOS (Info.plist)
```xml
<key>CFBundleDisplayName</key>
<string>DontForget</string>
<key>CFBundleIdentifier</key>
<string>com.yourcompany.dontforget</string>
<key>CFBundleVersion</key>
<string>1.0.0</string>
<key>NSLocationWhenInUseUsageDescription</key>
<string>DontForget uses your location to provide location-based reminders</string>
<key>NSCalendarsUsageDescription</key>
<string>DontForget accesses your calendar to check for conflicts and schedule reminders</string>
<key>NSMicrophoneUsageDescription</key>
<string>DontForget uses the microphone for voice-to-text input when creating tasks</string>
<key>NSCameraUsageDescription</key>
<string>DontForget uses the camera to scan documents and add them to tasks</string>
```

### Android (AndroidManifest.xml)
```xml
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.READ_CALENDAR" />
<uses-permission android:name="android.permission.WRITE_CALENDAR" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
```

## Environment Configuration

### Development Environment
```typescript
export const CONFIG = {
  API_BASE_URL: 'http://localhost:3000/api',
  SENTRY_DSN: 'your-dev-sentry-dsn',
  POSTHOG_API_KEY: 'your-dev-posthog-key',
  REVENUE_CAT_API_KEY: 'your-dev-revenuecat-key',
  ENVIRONMENT: 'development',
};
```

### Production Environment
```typescript
export const CONFIG = {
  API_BASE_URL: 'https://api.dontforget.app',
  SENTRY_DSN: 'your-prod-sentry-dsn',
  POSTHOG_API_KEY: 'your-prod-posthog-key',
  REVENUE_CAT_API_KEY: 'your-prod-revenuecat-key',
  ENVIRONMENT: 'production',
};
```

## Security Configuration

### App Transport Security (iOS)
```xml
<key>NSAppTransportSecurity</key>
<dict>
    <key>NSAllowsArbitraryLoads</key>
    <false/>
    <key>NSExceptionDomains</key>
    <dict>
        <key>localhost</key>
        <dict>
            <key>NSExceptionAllowsInsecureHTTPLoads</key>
            <true/>
        </dict>
    </dict>
</dict>
```

### Network Security Config (Android)
```xml
<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <domain-config cleartextTrafficPermitted="true">
        <domain includeSubdomains="true">localhost</domain>
        <domain includeSubdomains="true">10.0.2.2</domain>
    </domain-config>
</network-security-config>
```

## Build Configuration

### iOS Build Settings
- Bundle Identifier: com.yourcompany.dontforget
- Version: 1.0.0
- Build Number: 1
- Deployment Target: iOS 13.0+
- Architectures: arm64

### Android Build Configuration
```gradle
android {
    compileSdkVersion 34
    defaultConfig {
        applicationId "com.yourcompany.dontforget"
        minSdkVersion 21
        targetSdkVersion 34
        versionCode 1
        versionName "1.0.0"
    }
}
```

## Marketing Assets

### App Store Description
**Short Description (30 characters max):**
"Smart reminders with AI"

**Full Description:**
"DontForget is the intelligent task and reminder app that adapts to your life. With location-based reminders, calendar integration, and AI-powered suggestions, never miss what matters most.

Features:
• Smart location-based reminders
• Calendar conflict detection
• Voice-to-text task creation
• Collaborative lists
• Premium sync across devices
• Priority-based organization

Perfect for busy professionals, students, and anyone who wants to stay organized without the complexity."

### Keywords (iOS)
task manager, reminders, location, calendar, productivity, organization, todo, AI, smart, sync

### Category
Productivity

## Deployment Checklist

### Pre-launch
- [ ] Test on physical devices (iOS & Android)
- [ ] Verify all permissions work correctly
- [ ] Test subscription flow
- [ ] Verify analytics tracking
- [ ] Test crash reporting
- [ ] Performance testing
- [ ] Security audit
- [ ] Accessibility testing

### App Store Submission
- [ ] App icons uploaded
- [ ] Screenshots uploaded
- [ ] App description written
- [ ] Keywords selected
- [ ] Price tier set
- [ ] Age rating completed
- [ ] Review information provided

### Google Play Submission
- [ ] Feature graphic uploaded
- [ ] Screenshots uploaded
- [ ] Short description written
- [ ] Full description written
- [ ] Content rating completed
- [ ] Pricing & distribution settings

### Post-launch
- [ ] Monitor crash reports
- [ ] Track user analytics
- [ ] Monitor app store reviews
- [ ] Performance monitoring
- [ ] User feedback collection