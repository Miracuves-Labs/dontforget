import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  FlatList,
  SafeAreaView,
} from 'react-native';

const PRESET_COLORS = [
  '#6366F1', // indigo
  '#3b82f6', // blue
  '#10b981', // emerald
  '#f59e0b', // amber
  '#ef4444', // red
  '#ec4899', // pink
  '#8b5cf6', // violet
  '#06b6d4', // cyan
];

const PRESET_EMOJIS = [
  '📋', '✅', '📝', '🎯', '🏠', '🎒', '🛒', '💡',
  '🎵', '📚', '🏋️', '🍽️', '💊', '🧹', '💰', '🎁',
  '🐾', '🌱', '🔧', '✈️',
];

interface ColorEmojiPickerProps {
  visible: boolean;
  initialColor?: string;
  initialEmoji?: string;
  onConfirm: (color: string, emoji: string) => void;
  onClose: () => void;
}

export const ColorEmojiPicker: React.FC<ColorEmojiPickerProps> = ({
  visible,
  initialColor = '#6366F1',
  initialEmoji = '📋',
  onConfirm,
  onClose,
}) => {
  const [selectedColor, setSelectedColor] = useState(initialColor);
  const [selectedEmoji, setSelectedEmoji] = useState(initialEmoji);

  const handleConfirm = () => {
    onConfirm(selectedColor, selectedEmoji);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <SafeAreaView style={styles.sheet}>
          <View style={styles.handle} />

          <Text style={styles.title}>Customize List</Text>

          {/* Preview */}
          <View style={[styles.preview, { borderLeftColor: selectedColor }]}>
            <Text style={styles.previewEmoji}>{selectedEmoji}</Text>
            <Text style={styles.previewLabel}>Preview</Text>
          </View>

          {/* Color swatches */}
          <Text style={styles.sectionLabel}>Color</Text>
          <View style={styles.colorRow}>
            {PRESET_COLORS.map((color) => (
              <TouchableOpacity
                key={color}
                style={[
                  styles.swatch,
                  { backgroundColor: color },
                  selectedColor === color && styles.swatchSelected,
                ]}
                onPress={() => setSelectedColor(color)}
                activeOpacity={0.8}
              />
            ))}
          </View>

          {/* Emoji grid */}
          <Text style={styles.sectionLabel}>Emoji</Text>
          <FlatList
            data={PRESET_EMOJIS}
            keyExtractor={(item) => item}
            numColumns={5}
            scrollEnabled={false}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.emojiCell,
                  selectedEmoji === item && {
                    backgroundColor: selectedColor + '22',
                    borderColor: selectedColor,
                  },
                ]}
                onPress={() => setSelectedEmoji(item)}
                activeOpacity={0.75}
              >
                <Text style={styles.emojiText}>{item}</Text>
              </TouchableOpacity>
            )}
            contentContainerStyle={styles.emojiGrid}
          />

          {/* Actions */}
          <View style={styles.actions}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmBtn, { backgroundColor: selectedColor }]}
              onPress={handleConfirm}
            >
              <Text style={styles.confirmText}>Done</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelBtn: {
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    flex: 1,
    paddingVertical: 14,
  },
  cancelText: {
    color: '#374151',
    fontSize: 16,
    fontWeight: '600',
  },
  colorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  confirmBtn: {
    alignItems: 'center',
    borderRadius: 12,
    flex: 1,
    paddingVertical: 14,
  },
  confirmText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  emojiCell: {
    alignItems: 'center',
    aspectRatio: 1,
    backgroundColor: '#f3f4f6',
    borderColor: 'transparent',
    borderRadius: 10,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    margin: 4,
  },
  emojiGrid: {
    marginBottom: 20,
  },
  emojiText: {
    fontSize: 24,
  },
  handle: {
    alignSelf: 'center',
    backgroundColor: '#d1d5db',
    borderRadius: 2,
    height: 4,
    marginBottom: 16,
    marginTop: 10,
    width: 40,
  },
  overlay: {
    backgroundColor: 'rgba(0,0,0,0.4)',
    flex: 1,
    justifyContent: 'flex-end',
  },
  preview: {
    alignItems: 'center',
    backgroundColor: '#f9fafb',
    borderLeftWidth: 4,
    borderRadius: 8,
    flexDirection: 'row',
    marginBottom: 20,
    paddingLeft: 12,
    paddingVertical: 8,
  },
  previewEmoji: {
    fontSize: 28,
    marginRight: 10,
  },
  previewLabel: {
    color: '#6b7280',
    fontSize: 15,
  },
  sectionLabel: {
    color: '#6b7280',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 10,
    textTransform: 'uppercase',
  },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  swatch: {
    borderRadius: 18,
    height: 36,
    width: 36,
  },
  swatchSelected: {
    borderColor: '#1f2937',
    borderWidth: 3,
  },
  title: {
    color: '#111827',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
});
