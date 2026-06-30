import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import dayjs from 'dayjs';
import { SyncService } from '../services/SyncService';
import { useAuth } from '../contexts/AuthContext';
import type { RootStackScreenProps } from '../navigation/types';

// ─── Types ────────────────────────────────────────────────────────────────────

type Priority = 0 | 1 | 2;

interface Task {
  id: string;
  title: string;
  completed: boolean;
  createdAt: string;
  dueDate?: string;
  priority?: Priority;
}

interface RawTask {
  id: string;
  content?: string;
  title?: string;
  completed?: boolean;
  createdAt: string;
  dueDate?: string;
  priority?: number;
}

// ─── Priority meta ────────────────────────────────────────────────────────────

const PRIORITY_META: Record<Priority, { label: string; color: string }> = {
  0: { label: 'Low', color: '#9ca3af' },
  1: { label: 'Normal', color: '#3b82f6' },
  2: { label: 'High', color: '#ef4444' },
};

// ─── Stats computation ────────────────────────────────────────────────────────

interface Stats {
  completedToday: number;
  completionRate7d: number | null; // null when no tasks due in period
  streak: number;
  byPriority: Array<{ priority: Priority; label: string; color: string; count: number; total: number }>;
}

function computeStats(tasks: Task[]): Stats {
  const today = dayjs().startOf('day');

  // Completed today
  const completedToday = tasks.filter(
    (t) =>
      t.completed &&
      t.dueDate &&
      dayjs(t.dueDate).isSame(today, 'day'),
  ).length;

  // 7-day completion rate
  const window7Start = today.subtract(6, 'day');
  const due7d = tasks.filter(
    (t) =>
      t.dueDate &&
      !dayjs(t.dueDate).isBefore(window7Start, 'day') &&
      !dayjs(t.dueDate).isAfter(today, 'day'),
  );
  const completionRate7d =
    due7d.length > 0
      ? Math.round((due7d.filter((t) => t.completed).length / due7d.length) * 100)
      : null;

  // Streak: consecutive days (going backwards from today) where ≥1 task completed
  let streak = 0;
  let cursor = today;
      // eslint-disable-next-line no-constant-condition
  while (true) {
    const dateStr = cursor.format('YYYY-MM-DD');
    const completedOnCursor = tasks.some(
      (t) =>
        t.completed &&
        t.dueDate &&
        dayjs(t.dueDate).format('YYYY-MM-DD') === dateStr,
    );
    if (!completedOnCursor) {break;}
    streak += 1;
    cursor = cursor.subtract(1, 'day');
  }

  // By priority
  const byPriority = ([2, 1, 0] as Priority[]).map((p) => {
    const forPriority = tasks.filter((t) => (t.priority ?? 1) === p);
    const completed = forPriority.filter((t) => t.completed).length;
    return {
      priority: p,
      label: PRIORITY_META[p].label,
      color: PRIORITY_META[p].color,
      count: completed,
      total: forPriority.length,
    };
  });

  return { completedToday, completionRate7d, streak, byPriority };
}

// ─── Component ────────────────────────────────────────────────────────────────

export const StatsScreen: React.FC<RootStackScreenProps<'Stats'>> = () => {
  const { isAuthenticated } = useAuth();
  const syncService = SyncService.getInstance();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      if (!isAuthenticated) {
        const today = dayjs();
        const yesterday = today.subtract(1, 'day');
        const twoDaysAgo = today.subtract(2, 'day');
        setTasks([
          {
            id: 'd1',
            title: 'Morning workout',
            completed: true,
            createdAt: today.toISOString(),
            dueDate: today.toISOString(),
            priority: 1,
          },
          {
            id: 'd2',
            title: 'Read book',
            completed: false,
            createdAt: today.toISOString(),
            dueDate: today.toISOString(),
            priority: 0,
          },
          {
            id: 'd3',
            title: 'Doctor visit',
            completed: true,
            createdAt: yesterday.toISOString(),
            dueDate: yesterday.toISOString(),
            priority: 2,
          },
          {
            id: 'd4',
            title: 'Submit report',
            completed: true,
            createdAt: twoDaysAgo.toISOString(),
            dueDate: twoDaysAgo.toISOString(),
            priority: 2,
          },
        ]);
        return;
      }

      const result = await syncService.pullSync();
      if (result.success) {
        const raw = (result.data?.tasks ?? []) as RawTask[];
        setTasks(
          raw.map((r) => ({
            id: r.id,
            title: r.content ?? r.title ?? 'Untitled',
            completed: r.completed ?? false,
            createdAt: r.createdAt,
            dueDate: r.dueDate,
            priority: (r.priority ?? 1) as Priority,
          })),
        );
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, syncService]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator
          size="large"
          color="#6366f1"
          style={styles.loader}
        />
      </SafeAreaView>
    );
  }

  const stats = computeStats(tasks);
  const totalTasks = tasks.length;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Text style={styles.heading}>Your Stats</Text>
        <Text style={styles.subheading}>
          {dayjs().format('dddd, MMMM D, YYYY')}
        </Text>

        {/* Top row cards */}
        <View style={styles.cardRow}>
          <StatCard
            value={String(stats.completedToday)}
            label="Completed Today"
            color="#6366f1"
          />
          <StatCard
            value={
              stats.completionRate7d !== null
                ? `${stats.completionRate7d}%`
                : '–'
            }
            label="7-Day Rate"
            color="#10b981"
          />
          <StatCard
            value={String(stats.streak)}
            label={stats.streak === 1 ? 'Day Streak' : 'Day Streak'}
            color="#f59e0b"
          />
        </View>

        {/* Total tasks card */}
        <View style={styles.totalCard}>
          <Text style={styles.totalNumber}>{totalTasks}</Text>
          <Text style={styles.totalLabel}>Total Tasks</Text>
          <Text style={styles.totalSub}>
            {tasks.filter((t) => t.completed).length} completed ·{' '}
            {tasks.filter((t) => !t.completed).length} pending
          </Text>
        </View>

        {/* Priority breakdown */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tasks by Priority</Text>
          {stats.byPriority.map(({ priority, label, color, count, total }) => (
            <PriorityBar
              key={priority}
              label={label}
              color={color}
              count={count}
              total={total}
            />
          ))}
        </View>

        {/* Streak tip */}
        {stats.streak === 0 && (
          <View style={styles.tipCard}>
            <Text style={styles.tipEmoji}>🔥</Text>
            <Text style={styles.tipText}>
              Complete a task today to start your streak!
            </Text>
          </View>
        )}
        {stats.streak >= 7 && (
          <View style={[styles.tipCard, { backgroundColor: '#fef3c7' }]}>
            <Text style={styles.tipEmoji}>🏆</Text>
            <Text style={styles.tipText}>
              Amazing! {stats.streak} day streak – keep it up!
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatCard({
  value,
  label,
  color,
}: {
  value: string;
  label: string;
  color: string;
}) {
  return (
    <View style={[styles.statCard, { borderTopColor: color }]}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function PriorityBar({
  label,
  color,
  count,
  total,
}: {
  label: string;
  color: string;
  count: number;
  total: number;
}) {
  const pct = total > 0 ? count / total : 0;

  return (
    <View style={styles.barRow}>
      <View style={styles.barLabelGroup}>
        <View style={[styles.barDot, { backgroundColor: color }]} />
        <Text style={styles.barLabel}>{label}</Text>
      </View>
      <View style={styles.barTrack}>
        <View
          style={[
            styles.barFill,
            { backgroundColor: color, width: `${Math.round(pct * 100)}%` },
          ]}
        />
      </View>
      <Text style={styles.barCount}>
        {count}/{total}
      </Text>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#f8fafc',
    flex: 1,
  },
  loader: {
    marginTop: 60,
  },
  scroll: {
    paddingBottom: 40,
    paddingHorizontal: 20,
    paddingTop: 8,
  },

  heading: {
    color: '#111827',
    fontSize: 26,
    fontWeight: '800',
    marginTop: 8,
  },
  subheading: {
    color: '#6b7280',
    fontSize: 14,
    marginBottom: 20,
    marginTop: 2,
  },

  // Top row
  cardRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  statCard: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 14,
    borderTopWidth: 4,
    elevation: 2,
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 4,
  },
  statValue: {
    fontSize: 28,
    fontWeight: '800',
  },
  statLabel: {
    color: '#6b7280',
    fontSize: 11,
    fontWeight: '500',
    marginTop: 4,
    textAlign: 'center',
  },

  // Total card
  totalCard: {
    alignItems: 'center',
    backgroundColor: '#6366f1',
    borderRadius: 16,
    elevation: 4,
    marginBottom: 20,
    paddingHorizontal: 24,
    paddingVertical: 20,
    shadowColor: '#6366f1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  totalNumber: {
    color: '#fff',
    fontSize: 48,
    fontWeight: '900',
    lineHeight: 52,
  },
  totalLabel: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
  },
  totalSub: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
    marginTop: 6,
  },

  // Section
  section: {
    backgroundColor: '#fff',
    borderRadius: 16,
    elevation: 2,
    marginBottom: 16,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  sectionTitle: {
    color: '#374151',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 16,
    textTransform: 'uppercase',
  },

  // Priority bar
  barRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  barLabelGroup: {
    alignItems: 'center',
    flexDirection: 'row',
    width: 72,
  },
  barDot: {
    borderRadius: 5,
    height: 10,
    marginRight: 6,
    width: 10,
  },
  barLabel: {
    color: '#374151',
    fontSize: 13,
    fontWeight: '500',
  },
  barTrack: {
    backgroundColor: '#f3f4f6',
    borderRadius: 5,
    flex: 1,
    height: 10,
    overflow: 'hidden',
  },
  barFill: {
    borderRadius: 5,
    height: 10,
    minWidth: 2,
  },
  barCount: {
    color: '#9ca3af',
    fontSize: 12,
    textAlign: 'right',
    width: 36,
  },

  // Tip card
  tipCard: {
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    borderRadius: 14,
    flexDirection: 'row',
    marginBottom: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  tipEmoji: {
    fontSize: 22,
    marginRight: 10,
  },
  tipText: {
    color: '#374151',
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
});
