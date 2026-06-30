import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export interface Tag {
  id: string;
  name: string;
  color?: string;
}

interface TagChipProps {
  tag: Tag;
  onRemove?: () => void;
}

export const TagChip: React.FC<TagChipProps> = ({ tag, onRemove }) => {
  const bgColor = tag.color ?? '#6B7280';
  return (
    <View style={[styles.chip, { backgroundColor: bgColor }]}>
      <Text style={styles.label} numberOfLines={1}>
        {tag.name}
      </Text>
      {onRemove && (
        <TouchableOpacity
          onPress={onRemove}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        >
          <Text style={styles.remove}>×</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  chip: {
    alignItems: 'center',
    borderRadius: 99,
    flexDirection: 'row',
    marginBottom: 4,
    marginRight: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  label: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    maxWidth: 100,
  },
  remove: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 18,
    marginLeft: 4,
  },
});
