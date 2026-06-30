import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  FlatList,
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


// ─── Constants ────────────────────────────────────────────────────────────────

const PRIORITY_COLORS: Record<Priority, string> = {
  0: '#9ca3af',
  1: '#3b82f6',
  2: '#ef4444',
};

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Returns all tasks due on a given date string (YYYY-MM-DD). */
function tasksForDay(tasks: Task[], dateStr: string): Task[] {
  return tasks.filter(
    (t) => t.dueDate && dayjs(t.dueDate).format('YYYY-MM-DD') === dateStr,
  );
}

/** Returns the dot color for a day: highest priority task color, or undefined. */
function dotColorForDay(tasks: Task[], dateStr: string): string | undefined {
  const dayTasks = tasksForDay(tasks, dateStr);
  if (dayTasks.length === 0) {return undefined;}
  const maxPriority = Math.max(...dayTasks.map((t) => t.priority ?? 1)) as Priority;
  return PRIORITY_COLORS[maxPriority];
}

// ─── Component ────────────────────────────────────────────────────────────────

export const CalendarScreen: React.FC<RootStackScreenProps<'Calendar'>> = ({
  navigation: _navigation,
}) => {
  const { isAuthenticated } = useAuth();
  const syncService = SyncService.getInstance();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  // currentMonth is the first day of the displayed month
  const [currentMonth, setCurrentMonth] = useState(() =>
    dayjs().startOf('month'),
  );
  const [selectedDate, setSelectedDate] = useState<string>(
    dayjs().format('YYYY-MM-DD'),
  );

  // ─── Data loading ──────────────────────────────────────────────────────────

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      if (!isAuthenticated) {
        const today = dayjs().format('YYYY-MM-DD');
        const yesterday = dayjs().subtract(1, 'day').format('YYYY-MM-DD');
        setTasks([
          {
            id: 'demo-1',
            title: 'Buy groceries',
            completed: false,
            createdAt: new Date().toISOString(),
            dueDate: `${today}T09:00:00.000Z`,
            priority: 1,
          },
          {
            id: 'demo-2',
            title: 'Doctor appointment',
            completed: true,
            createdAt: new Date().toISOString(),
            dueDate: `${yesterday}T14:00:00.000Z`,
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

  // ─── Calendar grid computation ─────────────────────────────────────────────

  const daysInMonth = currentMonth.daysInMonth();
  // Day-of-week offset: 0=Sun … 6=Sat
  const startOffset = currentMonth.day();
  const totalCells = Math.ceil((daysInMonth + startOffset) / 7) * 7;

  const cells: Array<string | null> = [];
  for (let i = 0; i < totalCells; i++) {
    const dayIndex = i - startOffset + 1;
    if (dayIndex < 1 || dayIndex > daysInMonth) {
      cells.push(null);
    } else {
      cells.push(currentMonth.date(dayIndex).format('YYYY-MM-DD'));
    }
  }

  const today = dayjs().format('YYYY-MM-DD');
  const selectedTasks = tasksForDay(tasks, selectedDate);

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.container}>
      {/* Month navigation */}
      <View style={styles.monthNav}>
        <TouchableOpacity
          style={styles.navBtn}
          onPress={() => setCurrentMonth((m) => m.subtract(1, 'month'))}
        >
          <Text style={styles.navArrow}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.monthLabel}>
          {currentMonth.format('MMMM YYYY')}
        </Text>
        <TouchableOpacity
          style={styles.navBtn}
          onPress={() => setCurrentMonth((m) => m.add(1, 'month'))}
        >
          <Text style={styles.navArrow}>›</Text>
        </TouchableOpacity>
      </View>

      {/* Day-of-week headers */}
      <View style={styles.dayHeaderRow}>
        {DAY_LABELS.map((d) => (
          <Text key={d} style={styles.dayHeader}>
            {d}
          </Text>
        ))}
      </View>

      {/* Calendar grid */}
      {loading ? (
        <ActivityIndicator
          size="large"
          color="#6366f1"
          style={styles.loader}
        />
      ) : (
        <View style={styles.grid}>
          {cells.map((dateStr, idx) => {
            if (!dateStr) {
              return <View key={`empty-${idx}`} style={styles.emptyCell} />;
            }
            const dot = dotColorForDay(tasks, dateStr);
            const isToday = dateStr === today;
            const isSelected = dateStr === selectedDate;

            return (
              <TouchableOpacity
                key={dateStr}
                style={[
                  styles.dayCell,
                  isToday && styles.dayCellToday,
                  isSelected && styles.dayCellSelected,
                ]}
                onPress={() => setSelectedDate(dateStr)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.dayText,
                    isToday && styles.dayTextToday,
                    isSelected && styles.dayTextSelected,
                  ]}
                >
                  {dayjs(dateStr).date()}
                </Text>
                {dot ? (
                  <View style={[styles.dot, { backgroundColor: dot }]} />
                ) : (
                  <View style={styles.dotPlaceholder} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* Selected day tasks */}
      <View style={styles.dayDetail}>
        <Text style={styles.dayDetailHeader}>
          {dayjs(selectedDate).format('dddd, MMM D')}
          {' · '}
          {selectedTasks.length === 0
            ? 'No tasks'
            : `${selectedTasks.length} task${selectedTasks.length !== 1 ? 's' : ''}`}
        </Text>
        <FlatList
          data={selectedTasks}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View style={styles.taskRow}>
              <View
                style={[
                  styles.taskPriorityDot,
                  {
                    backgroundColor:
                      PRIORITY_COLORS[(item.priority ?? 1) as Priority],
                  },
                ]}
              />
              <Text
                style={[
                  styles.taskTitle,
                  item.completed && styles.taskTitleDone,
                ]}
                numberOfLines={2}
              >
                {item.title}
              </Text>
              {item.completed && <Text style={styles.doneTag}>✓</Text>}
            </View>
          )}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              No tasks scheduled for this day.
            </Text>
          }
        />
      </View>
    </SafeAreaView>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const CELL_SIZE = 44;

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#f8fafc',
    flex: 1,
  },
  loader: {
    marginTop: 40,
  },

  // Month navigation
  monthNav: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderBottomColor: '#f3f4f6',
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  navBtn: {
    padding: 8,
  },
  navArrow: {
    color: '#6366f1',
    fontSize: 24,
    fontWeight: '600',
  },
  monthLabel: {
    color: '#111827',
    fontSize: 17,
    fontWeight: '700',
  },

  // Day headers
  dayHeaderRow: {
    backgroundColor: '#fff',
    flexDirection: 'row',
    paddingBottom: 6,
  },
  dayHeader: {
    color: '#9ca3af',
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    textTransform: 'uppercase',
  },

  // Grid
  grid: {
    backgroundColor: '#fff',
    borderBottomColor: '#e5e7eb',
    borderBottomWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingBottom: 8,
  },
  emptyCell: {
    height: CELL_SIZE,
    width: `${100 / 7}%`,
  },
  dayCell: {
    alignItems: 'center',
    borderRadius: 8,
    height: CELL_SIZE,
    justifyContent: 'center',
    width: `${100 / 7}%`,
  },
  dayCellToday: {
    backgroundColor: '#ede9fe',
  },
  dayCellSelected: {
    backgroundColor: '#6366f1',
  },
  dayText: {
    color: '#374151',
    fontSize: 14,
    fontWeight: '500',
  },
  dayTextToday: {
    color: '#6366f1',
    fontWeight: '700',
  },
  dayTextSelected: {
    color: '#fff',
    fontWeight: '700',
  },
  dot: {
    borderRadius: 3,
    height: 5,
    marginTop: 2,
    width: 5,
  },
  dotPlaceholder: {
    height: 5,
    marginTop: 2,
    width: 5,
  },

  // Day detail panel
  dayDetail: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  dayDetailHeader: {
    color: '#374151',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 10,
  },
  taskRow: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    elevation: 1,
    flexDirection: 'row',
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
  },
  taskPriorityDot: {
    borderRadius: 4,
    height: 8,
    marginRight: 10,
    width: 8,
  },
  taskTitle: {
    color: '#1f2937',
    flex: 1,
    fontSize: 15,
  },
  taskTitleDone: {
    color: '#9ca3af',
    textDecorationLine: 'line-through',
  },
  doneTag: {
    color: '#10b981',
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 8,
  },
  emptyText: {
    color: '#9ca3af',
    fontSize: 14,
    marginTop: 24,
    textAlign: 'center',
  },
});
