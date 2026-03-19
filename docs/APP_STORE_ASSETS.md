# App Store Asset Preparation Guide

This guide outlines the requirements, best practices, and procedures for preparing App Store (iOS) and Google Play Store (Android) launch assets for **DontForget**.

## 1. App Icon Generation

App icons are the first visual impression of the app. They must be crisp, recognizable, and meet strict platform requirements.

### iOS App Icon Sizes & Conventions

iOS requires multiple sizes of square icons without transparency (no alpha channel). Apple applies a mask to round the corners automatically.

Required sizes:

- App Store: 1024x1024px (`app-store-icon.png`)
- iPhone Settings: 29x29pt @2x (58x58px), @3x (87x87px)
- iPhone Spotlight: 40x40pt @2x (80x80px), @3x (120x120px)
- iPhone App Icon: 60x60pt @2x (120x120px), @3x (180x180px)
- iPad App Icon: 76x76pt @2x (152x152px)
- iPad Pro App Icon: 83.5x83.5pt @2x (167x167px)

### Android Adaptive Icon Requirements

Android requires adaptive icons, which consist of a foreground and background layer to support various device masking shapes (circle, squircle, rounded square).

Required formats:

- Foreground layer: 432x432px PNG with transparent background (safe zone is the central 288x288px)
- Background layer: 432x432px PNG (or an XML color/gradient definition)
- Legacy App Icon: 512x512px PNG (for Google Play Store listing)
- Legacy device icons: 192x192px PNG (HDPI, XHDPI, XXHDPI, XXXHDPI variants)

### Design Guidelines

- **Simplicity:** Keep it clean. Avoid text if possible. Focus on a single recognizable shape or logo.
- **Contrast:** Ensure the foreground pops against the background.
- **No Alpha on iOS:** iOS icons must have a flat, opaque background.

### Tool Recommendations

- [App Icon Generator (MakeAppIcon)](https://makeappicon.com/)
- [Figma's iOS/Android App Icon Templates](https://www.figma.com/)
- [Android Asset Studio](https://romannurik.github.io/AndroidAssetStudio/)

---

## 2. Splash Screen

Splash screens (or launch screens) bridge the gap between user tap and app rendering.

### iOS Launch Screen Requirements

- Configured using a `LaunchScreen.storyboard` in Xcode.
- Must adapt to all screen sizes automatically (using AutoLayout).
- Assets: Logo should be provided as `@2x` and `@3x` transparent PNGs or SVGs.
- Background Color: Defined natively in Xcode.

### Android Splash Screen Configuration

- Implemented via `splash_screen.xml` using the modern `SplashScreen` API.
- Assets: An animated or static vector drawable (SVG/XML) for the logo.
- Background Color: Configured in `colors.xml`.
- Window background should match the app's brand color.

### Branding Guidelines

- Use the primary brand color for the background or a clean white/dark mode background.
- The logo must be centered and proportionally sized (not too large).
- Do not include version numbers or loading spinners in the splash screen.

---

## 3. Screenshots

Screenshots demonstrate the app's core functionality and UI to prospective users.

### Required Sizes

#### iOS (App Store)

- **6.7" Display (iPhone Pro Max):** 1290x2796px (Portrait) or 2796x1290px (Landscape)
- **6.5" Display (iPhone Max):** 1242x2688px (Portrait) or 2688x1242px (Landscape)
- **5.5" Display (iPhone Plus):** 1242x2208px (Portrait) or 2208x1242px (Landscape)
- **iPad Pro (12.9"):** 2048x2732px (Portrait) or 2732x2048px (Landscape)

#### Android (Google Play)

- **Phone:** Minimum 320px width, max 3840px (e.g., 1080x1920px is standard)
- **7-inch Tablet:** Minimum 1024px width
- **10-inch Tablet:** Minimum 1024px width

### Screenshot Best Practices

- Showcase the most popular features in the first 2-3 screenshots.
- Clean up the status bar (use 100% battery, full WiFi, standard time like 9:41).
- Highlight key benefits with short, punchy caption text.

### Caption/Text Overlay Guidelines

- Keep text brief (2-5 words max).
- Use a highly legible font (e.g., San Francisco, Inter, Roboto).
- Ensure high contrast between the text and the background.

### Tool Recommendations

- [Rotato](https://rotato.app/)
- [Previewed](https://previewed.app/)
- [AppMockUp](https://appmockup.studio/)

---

## 4. Promotional Graphics

### Google Play Feature Graphic

- Required size: 1024x500px.
- Appears at the top of your Google Play Store listing.
- Avoid placing critical information near the edges or bottom third (where the play button overlay might appear).
- Keep text minimal; focus on branding and lifestyle imagery.

### App Store Preview Video Guidelines

- Length: 15 to 30 seconds.
- Format: .mov, .mp4, or .m4v.
- Focus strictly on the in-app experience and UI (Apple rejects videos that are too "marketing-heavy" or show devices/hands).
- Audio should be optional (most users watch with sound off); use text callouts if necessary.
