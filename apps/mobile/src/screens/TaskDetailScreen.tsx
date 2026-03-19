/**
 * TaskDetailScreen - Display and manage individual task with snooze functionality
 *
 * Features:
 * - Show task details with reminder information
 * - Display snooze chips when task has active reminders
 * - Allow snoozing to predefined times (15m, Later Today 7pm, Tomorrow 9am)
 * - Real-time updates when nextFireTs changes
 * - Mark task as done functionality
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import relativeTime from 'dayjs/plugin/relativeTime';
import calendar from 'dayjs/plugin/calendar';
import type { Task, Reminder } from '@dontforget/shared';
import { ServiceManager } from '../services/ServiceManager';
import { SnoozeUtilities } from '../services/SnoozeUtilities';
import { useUserSettings } from '../contexts/UserSettingsContext';
import type { RootStackScreenProps } from '../navigation/types';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(relativeTime);
dayjs.extend(calendar);

type Props = RootStackScreenProps<'TaskDetail'>;

interface TaskDetailState {
  task: Task | null;
  reminders: Reminder[];
  loading: boolean;
  error: string | null;
}

export const TaskDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { taskId } = route.params;
  const { timezone } = useUserSettings();
  const [state, setState] = useState<TaskDetailState>({
    task: null,
    reminders: [],
    loading: true,
    error: null,
  });
  const [snoozing, setSnoozing] = useState<string | null>(null);

  const serviceManager = ServiceManager.getInstance();
  const taskRepo = serviceManager.getTaskRepo();
  const reminderRepo = serviceManager.getReminderRepo();
  const notificationSchedulingService =
    serviceManager.getNotificationSchedulingService();

  // Load task and reminders
  useEffect(() => {
    loadTaskData();
  }, [taskId]);

  const loadTaskData = async () => {
    try {
      setState((prev) => ({ ...prev, loading: true, error: null }));

      // Load task
      const taskResult = await taskRepo.findById(taskId);
      if (!taskResult.success) {
        setState((prev) => ({
          ...prev,
          loading: false,
          error: `Failed to load task: ${taskResult.error.message}`,
        }));
        return;
      }

      // Load reminders for task
      const remindersResult = await reminderRepo.findByTask(taskId);
      if (!remindersResult.success) {
        setState((prev) => ({
          ...prev,
          loading: false,
          error: `Failed to load reminders: ${remindersResult.error.message}`,
        }));
        return;
      }

      setState((prev) => ({
        ...prev,
        task: taskResult.data,
        reminders: remindersResult.data,
        loading: false,
        error: null,
      }));
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      setState((prev) => ({
        ...prev,
        loading: false,
        error: errorMessage,
      }));
    }
  };

  const handleSnooze = async (
    snoozeType: 'SNOOZE_15M' | 'LATER_TODAY' | 'TOMORROW_9AM',
  ) => {
    if (!state.task || state.reminders.length === 0) {
      Alert.alert('Error', 'No active reminders to snooze');
      return;
    }

    try {
      setSnoozing(snoozeType);

      // Find the next upcoming reminder
      const now = dayjs().tz(timezone);
      const activeReminder = state.reminders
        .filter((r) => r.type === 'time' && dayjs(r.nextFireTs).isAfter(now))
        .sort((a, b) => dayjs(a.nextFireTs).diff(dayjs(b.nextFireTs)))[0];

      if (!activeReminder) {
        Alert.alert('Info', 'No upcoming reminders to snooze');
        return;
      }

      // Calculate new fire time
      let newFireTs: string;
      switch (snoozeType) {
        case 'SNOOZE_15M':
          newFireTs = SnoozeUtilities.calculateSnoozeTime(
            '15m',
            now.toISOString(),
            timezone,
          );
          break;
        case 'LATER_TODAY':
          newFireTs = SnoozeUtilities.calculateSnoozeTime(
            'tonight',
            now.toISOString(),
            timezone,
          );
          break;
        case 'TOMORROW_9AM':
          newFireTs = SnoozeUtilities.calculateSnoozeTime(
            'tomorrow_morning',
            now.toISOString(),
            timezone,
          );
          break;
        default:
          throw new Error('Invalid snooze type');
      }

      // Update reminder
      const updateResult = await reminderRepo.update(
        activeReminder.id,
        { nextFireTs: newFireTs },
        timezone,
      );

      if (!updateResult.success) {
        throw new Error(
          `Failed to update reminder: ${updateResult.error.message}`,
        );
      }

      // Reschedule notification
      const updatedReminder = updateResult.data;
      await notificationSchedulingService.onReminderUpdated(
        activeReminder,
        updatedReminder,
        { timezone },
      );

      // Reload data to show updated times
      await loadTaskData();

      // Show success message
      const fireTime = dayjs(newFireTs).tz(timezone);
      const timeText = fireTime.format('h:mm A');
      const dateText = fireTime.calendar();
      Alert.alert('Snoozed', `Reminder will fire ${dateText} at ${timeText}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      Alert.alert('Error', `Failed to snooze reminder: ${errorMessage}`);
      console.error('Snooze error:', error);
    } finally {
      setSnoozing(null);
    }
  };

  const handleMarkDone = async () => {
    if (!state.task) return;

    try {
      Alert.alert(
        'Mark Done',
        'Are you sure you want to mark this task as complete?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Mark Done',
            style: 'default',
            onPress: async () => {
              try {
                // Update task as completed
                if (!state.task) return;
                const updateResult = await taskRepo.update(state.task.id, {
                  status: 'done',
                });

                if (!updateResult.success) {
                  throw new Error(
                    `Failed to mark task done: ${updateResult.error.message}`,
                  );
                }

                // Cancel any pending notifications
                for (const reminder of state.reminders) {
                  await notificationSchedulingService.onReminderDeleted(
                    reminder,
                  );
                }

                navigation.goBack();
              } catch (error) {
                const errorMessage =
                  error instanceof Error ? error.message : 'Unknown error';
                Alert.alert(
                  'Error',
                  `Failed to mark task done: ${errorMessage}`,
                );
              }
            },
          },
        ],
      );
    } catch (error) {
      console.error('Mark done error:', error);
    }
  };

  const formatFireTime = (fireTs: string) => {
    const fireTime = dayjs(fireTs).tz(timezone);
    const now = dayjs().tz(timezone);

    if (fireTime.isBefore(now)) {
      return `Due ${fireTime.fromNow()}`;
    } else {
      return `Due ${fireTime.fromNow()} (${fireTime.format('MMM D, h:mm A')})`;
    }
  };

  if (state.loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text style={styles.loadingText}>Loading task...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (state.error || !state.task) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>
            {state.error || 'Task not found'}
          </Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadTaskData}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const activeReminders = state.reminders.filter(
    (r) => r.type === 'time' && dayjs(r.nextFireTs).isAfter(dayjs()),
  );
  const hasActiveReminders = activeReminders.length > 0;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backButtonText}>← Back</Text>
          </TouchableOpacity>
        </View>

        {/* Task Details */}
        <View style={styles.taskSection}>
          <Text style={styles.taskTitle}>{state.task.title}</Text>
          {state.task.notes && (
            <Text style={styles.taskDescription}>{state.task.notes}</Text>
          )}

          <View style={styles.taskMeta}>
            <Text style={styles.metaText}>
              Created {dayjs(state.task.createdAt).fromNow()}
            </Text>
            {state.task.status === 'done' && (
              <Text style={styles.metaText}>Completed</Text>
            )}
          </View>
        </View>

        {/* Reminders Section */}
        {hasActiveReminders && (
          <View style={styles.remindersSection}>
            <Text style={styles.sectionTitle}>Active Reminders</Text>
            {activeReminders.map((reminder) => (
              <View key={reminder.id} style={styles.reminderCard}>
                <Text style={styles.reminderTime}>
                  {formatFireTime(reminder.nextFireTs)}
                </Text>
                {reminder.repeatRule && (
                  <Text style={styles.reminderRepeat}>Repeating</Text>
                )}
                {reminder.shiftedByQuietHours && (
                  <Text style={styles.reminderShifted}>
                    Shifted by quiet hours: {reminder.lastShiftReason}
                  </Text>
                )}
              </View>
            ))}
          </View>
        )}

        {/* Snooze Actions */}
        {hasActiveReminders && state.task.status !== 'done' && (
          <View style={styles.snoozeSection}>
            <Text style={styles.sectionTitle}>Snooze Options</Text>
            <View style={styles.snoozeButtons}>
              <TouchableOpacity
                style={[
                  styles.snoozeButton,
                  snoozing === 'SNOOZE_15M' && styles.snoozeButtonLoading,
                ]}
                onPress={() => handleSnooze('SNOOZE_15M')}
                disabled={snoozing !== null}
              >
                {snoozing === 'SNOOZE_15M' ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.snoozeButtonText}>⏰ 15 min</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.snoozeButton,
                  snoozing === 'LATER_TODAY' && styles.snoozeButtonLoading,
                ]}
                onPress={() => handleSnooze('LATER_TODAY')}
                disabled={snoozing !== null}
              >
                {snoozing === 'LATER_TODAY' ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.snoozeButtonText}>🌅 7pm</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.snoozeButton,
                  snoozing === 'TOMORROW_9AM' && styles.snoozeButtonLoading,
                ]}
                onPress={() => handleSnooze('TOMORROW_9AM')}
                disabled={snoozing !== null}
              >
                {snoozing === 'TOMORROW_9AM' ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.snoozeButtonText}>🌄 Tomorrow 9am</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Actions */}
        {state.task.status !== 'done' && (
          <View style={styles.actionsSection}>
            <TouchableOpacity
              style={styles.doneButton}
              onPress={handleMarkDone}
            >
              <Text style={styles.doneButtonText}>✓ Mark Done</Text>
            </TouchableOpacity>
          </View>
        )}

        {state.task.status === 'done' && (
          <View style={styles.completedSection}>
            <Text style={styles.completedText}>✅ Task Completed</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6b7280',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    fontSize: 16,
    color: '#ef4444',
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    marginBottom: 20,
  },
  backButton: {
    alignSelf: 'flex-start',
  },
  backButtonText: {
    fontSize: 16,
    color: '#3b82f6',
    fontWeight: '500',
  },
  taskSection: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  taskTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 8,
  },
  taskDescription: {
    fontSize: 16,
    color: '#6b7280',
    lineHeight: 24,
    marginBottom: 16,
  },
  taskMeta: {
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    paddingTop: 16,
  },
  metaText: {
    fontSize: 14,
    color: '#9ca3af',
    marginBottom: 4,
  },
  remindersSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  reminderCard: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  reminderTime: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  reminderRepeat: {
    fontSize: 14,
    color: '#3b82f6',
    fontWeight: '500',
  },
  reminderShifted: {
    fontSize: 12,
    color: '#f59e0b',
    fontStyle: 'italic',
    marginTop: 4,
  },
  snoozeSection: {
    marginBottom: 20,
  },
  snoozeButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  snoozeButton: {
    flex: 1,
    backgroundColor: '#3b82f6',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  snoozeButtonLoading: {
    backgroundColor: '#9ca3af',
  },
  snoozeButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  actionsSection: {
    marginBottom: 20,
  },
  doneButton: {
    backgroundColor: '#10b981',
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  doneButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
  },
  completedSection: {
    backgroundColor: '#f0fdf4',
    borderRadius: 8,
    padding: 20,
    alignItems: 'center',
  },
  completedText: {
    fontSize: 18,
    color: '#10b981',
    fontWeight: '600',
  },
});
