import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

interface ListCardProps {
  list: {
    id: string;
    name: string;
    color?: string;
    emoji?: string;
    taskCount?: number;
  };
  onPress: () => void;
}

export const ListCard: React.FC<ListCardProps> = ({ list, onPress }) => {
  const borderColor = list.color ?? '#6366F1';
  const emoji = list.emoji ?? '📋';
  const taskCount = list.taskCount ?? 0;

  return (
    <TouchableOpacity
      style={[styles.card, { borderLeftColor: borderColor }]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <Text style={styles.emoji}>{emoji}</Text>
      <View style={styles.textBlock}>
        <Text style={styles.name} numberOfLines={1}>
          {list.name}
        </Text>
        <Text style={styles.count}>
          {taskCount === 1 ? '1 task' : `${taskCount} tasks`}
        </Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderLeftWidth: 4,
    borderRadius: 12,
    elevation: 2,
    flexDirection: 'row',
    marginBottom: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07,
    shadowRadius: 3,
  },
  chevron: {
    color: '#d1d5db',
    fontSize: 22,
    marginLeft: 8,
  },
  count: {
    color: '#6b7280',
    fontSize: 13,
    marginTop: 2,
  },
  emoji: {
    fontSize: 24,
    marginRight: 12,
  },
  name: {
    color: '#1f2937',
    fontSize: 16,
    fontWeight: '700',
  },
  textBlock: {
    flex: 1,
  },
});
