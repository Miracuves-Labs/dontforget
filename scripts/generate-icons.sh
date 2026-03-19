#!/bin/bash

# Simple script to generate iOS and Android icons using ImageMagick
# Usage: ./generate-icons.sh path/to/icon-master.png

if [ -z "$1" ]; then
  echo "Usage: $0 <path_to_1024x1024_icon.png>"
  exit 1
fi

SOURCE_ICON="$1"
if [ ! -f "$SOURCE_ICON" ]; then
  echo "Error: Source icon not found at $SOURCE_ICON"
  exit 1
fi

# Ensure ImageMagick is installed
if ! command -v magick &> /dev/null && ! command -v convert &> /dev/null; then
  echo "Error: ImageMagick is not installed."
  echo "Please install it via 'brew install imagemagick' or similar."
  exit 1
fi

# Detect whether to use 'magick' or 'convert'
IM_CMD="convert"
if command -v magick &> /dev/null; then
  IM_CMD="magick"
fi

echo "Generating iOS Icons..."
IOS_DIR="apps/mobile/ios/DontForget/Images.xcassets/AppIcon.appiconset"
mkdir -p "$IOS_DIR"

# Generate iOS sizes based on Contents.json requirements
$IM_CMD "$SOURCE_ICON" -resize 40x40 "$IOS_DIR/icon-40.png"
$IM_CMD "$SOURCE_ICON" -resize 60x60 "$IOS_DIR/icon-60.png"
$IM_CMD "$SOURCE_ICON" -resize 58x58 "$IOS_DIR/icon-58.png"
$IM_CMD "$SOURCE_ICON" -resize 87x87 "$IOS_DIR/icon-87.png"
$IM_CMD "$SOURCE_ICON" -resize 80x80 "$IOS_DIR/icon-80.png"
$IM_CMD "$SOURCE_ICON" -resize 120x120 "$IOS_DIR/icon-120.png"
$IM_CMD "$SOURCE_ICON" -resize 180x180 "$IOS_DIR/icon-180.png"
$IM_CMD "$SOURCE_ICON" -resize 20x20 "$IOS_DIR/icon-20.png"
$IM_CMD "$SOURCE_ICON" -resize 29x29 "$IOS_DIR/icon-29.png"
$IM_CMD "$SOURCE_ICON" -resize 76x76 "$IOS_DIR/icon-76.png"
$IM_CMD "$SOURCE_ICON" -resize 152x152 "$IOS_DIR/icon-152.png"
$IM_CMD "$SOURCE_ICON" -resize 167x167 "$IOS_DIR/icon-167.png"
$IM_CMD "$SOURCE_ICON" -resize 1024x1024 "$IOS_DIR/icon-1024.png"

echo "Generating Android legacy icons..."
ANDROID_RES_DIR="apps/mobile/android/app/src/main/res"

# Generate Android mipmap sizes
mkdir -p "$ANDROID_RES_DIR/mipmap-mdpi"
$IM_CMD "$SOURCE_ICON" -resize 48x48 "$ANDROID_RES_DIR/mipmap-mdpi/ic_launcher.png"
$IM_CMD "$SOURCE_ICON" -resize 48x48 "$ANDROID_RES_DIR/mipmap-mdpi/ic_launcher_round.png"

mkdir -p "$ANDROID_RES_DIR/mipmap-hdpi"
$IM_CMD "$SOURCE_ICON" -resize 72x72 "$ANDROID_RES_DIR/mipmap-hdpi/ic_launcher.png"
$IM_CMD "$SOURCE_ICON" -resize 72x72 "$ANDROID_RES_DIR/mipmap-hdpi/ic_launcher_round.png"

mkdir -p "$ANDROID_RES_DIR/mipmap-xhdpi"
$IM_CMD "$SOURCE_ICON" -resize 96x96 "$ANDROID_RES_DIR/mipmap-xhdpi/ic_launcher.png"
$IM_CMD "$SOURCE_ICON" -resize 96x96 "$ANDROID_RES_DIR/mipmap-xhdpi/ic_launcher_round.png"

mkdir -p "$ANDROID_RES_DIR/mipmap-xxhdpi"
$IM_CMD "$SOURCE_ICON" -resize 144x144 "$ANDROID_RES_DIR/mipmap-xxhdpi/ic_launcher.png"
$IM_CMD "$SOURCE_ICON" -resize 144x144 "$ANDROID_RES_DIR/mipmap-xxhdpi/ic_launcher_round.png"

mkdir -p "$ANDROID_RES_DIR/mipmap-xxxhdpi"
$IM_CMD "$SOURCE_ICON" -resize 192x192 "$ANDROID_RES_DIR/mipmap-xxxhdpi/ic_launcher.png"
$IM_CMD "$SOURCE_ICON" -resize 192x192 "$ANDROID_RES_DIR/mipmap-xxxhdpi/ic_launcher_round.png"

echo "Note: For Android Adaptive Icons (v26+), please provide a separate transparent foreground (432x432) at $ANDROID_RES_DIR/mipmap-anydpi-v26/ic_launcher_foreground.png"
echo "Done!"
