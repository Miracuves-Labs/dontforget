# App Icons

Place your raw and generated icon assets in this directory.

## Requirements

### Source File

- We recommend starting with a high-resolution master file: `icon-master.png` (1024x1024px minimum).
- No transparency for iOS (must be a flat, opaque square).

### iOS Icons

- Use the `scripts/generate-icons.sh` script or an external tool to slice `icon-master.png` into the necessary `@2x` and `@3x` sizes.
- Place the generated icons into `apps/mobile/ios/DontForget/Images.xcassets/AppIcon.appiconset/`.

### Android Icons

- Needs adaptive icons.
- You must provide two layers: `ic_launcher_foreground.png` and `ic_launcher_background.png` (or an XML color).
- Keep your logo safely within the central 288x288px region of the 432x432px foreground image to avoid cropping.
