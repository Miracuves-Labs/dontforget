import React, { useState, useEffect, useCallback, useLayoutEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Animated,
} from 'react-native';
import Swipeable from 'react-native-gesture-handler/Swipeable';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { SyncService } from '../services/SyncService';
import { useAuth } from '../contexts/AuthContext';
import type { RootStackScreenProps } from '../navigation/types';

dayjs.extend(relativeTime);

// ─── Types ───────────────────────────────────────────────────────────────────

type FilterType = 'all' | 'today' | 'upcoming' | 'completed';
type Priority = 0 | 1 | 2;

interface Task {
  id: string;
  title: string;
  status: 'pending' | 'done' | 'snoozed';
  createdAt: string;
  completed: boolean;
  dueDate?: string;
  priority?: Priority;
}

interface Reminder {
  type: string;
  nextFireTs: string;
  taskId: string;
}

interface TaskWithReminders {
  task: Task;
  reminders: Reminder[];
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

interface RawReminder {
  taskId: string;
  type: string;
  nextFireTs: string;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const PRIORITY_COLORS: Record<Priority, string> = {
  0: '#9ca3af', // gray  – low
  1: '#3b82f6', // blue  – normal
  2: '#ef4444', // red   – high
};

const FILTER_TABS: { key: FilterType; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'today', label: 'Today' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Done' },
];

const EMPTY_MESSAGES: Record<FilterType, string> = {
  all: 'No tasks yet. Add your first task!',
  today: 'Nothing due today 🎉',
  upcoming: 'No upcoming tasks this week',
  completed: 'No completed tasks yet',
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getDueDateInfo(dueDate?: string): { label: string; color: string } | null {
  if (!dueDate) return null;
  const today = dayjs().startOf('day');
  const due = dayjs(dueDate).startOf('day');
  const diff = due.diff(today, 'day');
  if (diff < 0) return { label: 'Overdue', color: '#ef4444' };
  if (diff === 0) return { label: 'Today', color: '#f97316' };
  if (diff === 1) return { label: 'Tomorrow', color: '#3b82f6' };
  return { label: `${diff} days`, color: '#6b7280' };
}

function applyFilter(
  tasks: TaskWithReminders[],
  filter: FilterType,
): TaskWithReminders[] {
  const today = dayjs().startOf('day');
  switch (filter) {
    case 'today':
      return tasks.filter(
        ({ task }) =>
          !task.completed &&
          !!task.dueDate &&
          dayjs(task.dueDate).isSame(today, 'day'),
      );
    case 'upcoming': {
      const cutoff = today.add(7, 'day').endOf('day');
      return tasks.filter(({ task }) => {
        if (task.completed || !task.dueDate) return false;
        const due = dayjs(task.dueDate);
        return due.isAfter(today, 'day') && due.isBefore(cutoff);
      });
    }
    case 'completed':
      return tasks.filter(({ task }) => task.completed);
    default: // 'all'
      return tasks.filter(({ task }) => !task.completed);
  }
}

// ─── Component ───────────────────────────────────────────────────────────────

export const HomeScreen = ({
  navigation,
}: RootStackScreenProps<'Home'>) => {
  const [tasks, setTasks] = useState<TaskWithReminders[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<FilterType>('all');

  const { isAuthenticated, user, signOut } = useAuth();
  const syncService = SyncService.getInstance();

  // Refs for open swipeables — lets us close them programmatically
  const swipeableRefs = useRef<Map<string, InstanceType<typeof Swipeable>>>(
    new Map(),
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity
          onPress={() => navigation.navigate('Search')}
          style={{ marginRight: 16, padding: 4 }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={{ fontSize: 22 }}>🔍</Text>
        </TouchableOpacity>
      ),
    });
  }, [navigation]);

  useEffect(() => {
    loadTasks();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadTasks = async () => {
    try {
      setLoading(true);
      setError('');

      if (!isAuthenticated) {
        setTasks([
          {
            task: {
              id: 'demo-1',
              title: "Welcome to Don't Forget!",
              status: 'pending',
              createdAt: new Date().toISOString(),
              completed: false,
              priority: 1,
            },
            reminders: [],
          },
          {
            task: {
              id: 'demo-2',
              title: 'Sign in to sync across devices',
              status: 'pending',
              createdAt: new Date(Date.now() - 3_600_000).toISOString(),
              completed: false,
              priority: 0,
            },
            reminders: [],
          },
        ]);
        return;
      }

      setSyncing(true);
      const syncResult = await syncService.pullSync();

      if (!syncResult.success) {
        setError(`Sync failed: ${syncResult.error}`);
        setTasks([]);
        return;
      }

      const syncedTasks = (syncResult.data?.tasks ?? []) as RawTask[];
      const syncedReminders = (syncResult.data?.reminders ?? []) as RawReminder[];

      const tasksWithReminders: TaskWithReminders[] = syncedTasks.map(
        (raw) => ({
          task: {
            id: raw.id,
            title: raw.content ?? raw.title ?? 'Untitled Task',
            status: raw.completed ? ('done' as const) : ('pending' as const),
            createdAt: raw.createdAt,
            completed: raw.completed ?? false,
            dueDate: raw.dueDate,
            priority: (raw.priority ?? 1) as Priority,
          },
          reminders: syncedReminders
            .filter((r) => r.taskId === raw.id)
            .map((r) => ({ type: r.type, nextFireTs: r.nextFireTs, taskId: r.taskId })),
        }),
      );

      setTasks(tasksWithReminders);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      setError(
        msg.includes('No auth token') ? 'Please sign in to sync your tasks' : msg,
      );
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  };

  const markTaskComplete = useCallback(
    (taskId: string) => {
      swipeableRefs.current.get(taskId)?.close();

      setTasks((prev) =>
        prev.map(({ task, reminders }) =>
          task.id === taskId
            ? {
                task: { ...task, completed: true, status: 'done' as const },
                reminders,
              }
            : { task, reminders },
        ),
      );

      if (isAuthenticated) {
        syncService
          .pushSync({
            lists: [],
            tasks: [{ id: taskId, completed: true }],
            reminders: [],
          })
          .catch(() => {
            // sync failure is non-critical; local state already updated
          });
      }
    },
    [isAuthenticated, syncService],
  );

  const getNextReminderTime = (reminders: Reminder[]): string | null => {
    const now = dayjs();
    const upcoming = reminders
      .filter((r) => r.type === 'time' && dayjs(r.nextFireTs).isAfter(now))
      .sort((a, b) => dayjs(a.nextFireTs).diff(dayjs(b.nextFireTs)))[0];
    return upcoming ? dayjs(upcoming.nextFireTs).fromNow() : null;
  };

  const filteredTasks = applyFilter(tasks, selectedFilter);

  // ─── Render helpers ────────────────────────────────────────────────────────

  const renderRightActions = (
    taskId: string,
    _progress: Animated.AnimatedInterpolation<number>,
    _drag: Animated.AnimatedInterpolation<number>,
  ) => (
    <TouchableOpacity
      style={styles.swipeDoneAction}
      onPress={() => markTaskComplete(taskId)}
      activeOpacity={0.8}
    >
      <Text style={styles.swipeDoneText}>✓ Done</Text>
    </TouchableOpacity>
  );

  const renderTaskItem = ({ item }: { item: TaskWithReminders }) => {
    const { task, reminders } = item;
    const priorityColor = PRIORITY_COLORS[(task.priority ?? 1) as Priority];
    const dueDateInfo = getDueDateInfo(task.dueDate);
    const nextReminder = getNextReminderTime(reminders);

    return (
      <Swipeable
        ref={(ref) => {
          if (ref) {
            swipeableRefs.current.set(task.id, ref);
          } else {
            swipeableRefs.current.delete(task.id);
          }
        }}
        renderRightActions={(progress, drag) =>
          renderRightActions(task.id, progress, drag)
        }
        rightThreshold={40}
        overshootRight={false}
      >
        <TouchableOpacity
          style={styles.taskCard}
          activeOpacity={0.7}
          onPress={() =>
            navigation.navigate('TaskDetail', { taskId: task.id })
          }
        >
          <View
            style={[styles.priorityBar, { backgroundColor: priorityColor }]}
          />

          <View style={styles.taskCardContent}>
            <View style={styles.taskHeader}>
              <View
                style={[styles.priorityDot, { backgroundColor: priorityColor }]}
              />
              <Text
                style={[
                  styles.taskTitle,
                  task.completed && styles.taskTitleCompleted,
                ]}
                numberOfLines={1}
              >
                {task.title}
              </Text>
            </View>

            <View style={styles.taskMeta}>
              <Text style={styles.taskCreated}>
                {dayjs(task.createdAt).fromNow()}
              </Text>

              {dueDateInfo && (
                <Text style={[styles.taskDueDate, { color: dueDateInfo.color }]}>
                  {dueDateInfo.label}
                </Text>
              )}

              {nextReminder && !dueDateInfo && (
                <Text style={styles.taskReminder}>Due {nextReminder}</Text>
              )}
            </View>
          </View>
        </TouchableOpacity>
      </Swipeable>
    );
  };

  const renderListHeader = () => (
    <View>
      <Text style={styles.title}>Don't Forget</Text>
      <Text style={styles.subtitle}>
        Set a reminder in two taps; it fires with high reliability at the right
        time/place.
      </Text>

      <TouchableOpacity
        style={styles.quickButton}
        onPress={() => navigation.navigate('AddQuick')}
      >
        <Text style={styles.quickButtonText}>+ Quick Reminder</Text>
      </TouchableOpacity>

      <View style={styles.filterRow}>
        {FILTER_TABS.map(({ key, label }) => (
          <TouchableOpacity
            key={key}
            style={[
              styles.filterTab,
              selectedFilter === key && styles.filterTabActive,
            ]}
            onPress={() => setSelectedFilter(key)}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.filterTabText,
                selectedFilter === key && styles.filterTabTextActive,
              ]}
            >
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.sectionTitle}>
        {FILTER_TABS.find((t) => t.key === selectedFilter)?.label ?? 'Tasks'}
      </Text>

      {loading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color="#3b82f6" />
          <Text style={styles.loadingText}>Loading tasks…</Text>
        </View>
      )}

      {!!error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadTasks}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  const renderEmptyState = () => {
    if (loading || error) return null;
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>{EMPTY_MESSAGES[selectedFilter]}</Text>
      </View>
    );
  };

  const renderListFooter = () => (
    <View style={styles.bottomActions}>
      {isAuthenticated && (
        <View style={styles.userInfo}>
          <Text style={styles.userText}>
            Signed in as {user?.name ?? user?.email ?? 'User'}
          </Text>
          {syncing && (
            <View style={styles.syncIndicator}>
              <ActivityIndicator size="small" color="#3b82f6" />
              <Text style={styles.syncText}>Syncing…</Text>
            </View>
          )}
          <TouchableOpacity style={styles.signOutButton} onPress={signOut}>
            <Text style={styles.signOutButtonText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      )}

      {!isAuthenticated && (
        <TouchableOpacity
          style={styles.signInButton}
          onPress={() => navigation.navigate('Login')}
        >
          <Text style={styles.signInButtonText}>Sign In to Sync</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity
        style={styles.settingsButton}
        onPress={() => navigation.navigate('Settings')}
      >
        <Text style={styles.settingsButtonText}>Settings</Text>
      </TouchableOpacity>
    </View>
  );

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.container}>
      <FlatList<TaskWithReminders>
        style={styles.list}
        contentContainerStyle={styles.listContent}
        data={filteredTasks}
        keyExtractor={({ task }) => task.id}
        renderItem={renderTaskItem}
        ListHeaderComponent={renderListHeader}
        ListEmptyComponent={renderEmptyState}
        ListFooterComponent={renderListFooter}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={
          <RefreshControl
            refreshing={syncing}
            onRefresh={loadTasks}
            tintColor="#3b82f6"
            title="Pull to sync"
          />
        }
      />
    </SafeAreaView>
  );
};

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  list: {
    flex: 1,
  },
  listContent: {
    padding: 20,
    paddingBottom: 40,
  },

  // Header
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#6b7280',
    marginBottom: 24,
    lineHeight: 24,
  },

  // Quick-add button
  quickButton: {
    backgroundColor: '#6366f1',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 24,
  },
  quickButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },

  // Filter tabs
  filterRow: {
    flexDirection: 'row',
    backgroundColor: '#e5e7eb',
    borderRadius: 10,
    padding: 4,
    marginBottom: 20,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  filterTabActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  filterTabText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#6b7280',
  },
  filterTabTextActive: {
    color: '#1f2937',
    fontWeight: '600',
  },

  // Section title
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },

  // Loading / error / empty
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  loadingText: {
    marginLeft: 10,
    fontSize: 14,
    color: '#6b7280',
  },
  errorContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  errorText: {
    fontSize: 14,
    color: '#ef4444',
    textAlign: 'center',
    marginBottom: 10,
  },
  retryButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  retryButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '500',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    color: '#9ca3af',
    textAlign: 'center',
  },

  // Task card
  taskCard: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderRadius: 10,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  priorityBar: {
    width: 4,
  },
  taskCardContent: {
    flex: 1,
    padding: 14,
  },
  taskHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  priorityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  taskTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  taskTitleCompleted: {
    textDecorationLine: 'line-through',
    color: '#9ca3af',
  },
  taskMeta: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  taskCreated: {
    fontSize: 12,
    color: '#9ca3af',
  },
  taskDueDate: {
    fontSize: 12,
    fontWeight: '600',
  },
  taskReminder: {
    fontSize: 12,
    color: '#3b82f6',
    fontWeight: '500',
  },

  // Swipe action
  swipeDoneAction: {
    backgroundColor: '#22c55e',
    justifyContent: 'center',
    alignItems: 'center',
    width: 90,
    borderRadius: 10,
    marginLeft: 8,
  },
  swipeDoneText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 15,
  },

  // List separator
  separator: {
    height: 10,
  },

  // Bottom actions
  bottomActions: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  userInfo: {
    marginBottom: 16,
    padding: 16,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
  },
  userText: {
    fontSize: 14,
    color: '#374151',
    marginBottom: 8,
  },
  syncIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  syncText: {
    fontSize: 12,
    color: '#3b82f6',
    marginLeft: 8,
  },
  signOutButton: {
    backgroundColor: '#ef4444',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    alignItems: 'center',
  },
  signOutButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '500',
  },
  signInButton: {
    backgroundColor: '#3b82f6',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 16,
  },
  signInButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '500',
  },
  settingsButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    backgroundColor: '#e5e7eb',
    alignItems: 'center',
  },
  settingsButtonText: {
    color: '#374151',
    fontSize: 16,
    fontWeight: '500',
  },
});