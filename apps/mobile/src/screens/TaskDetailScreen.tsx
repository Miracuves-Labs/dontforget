/**
 * TaskDetailScreen - Fully editable task detail with subtasks, reminders, priority, and duration
 *
 * Features:
 * - Inline title / notes editing
 * - Priority selector (Low / Normal / High)
 * - Duration field (minutes)
 * - Subtasks section with add, toggle, inline input
 * - Multiple reminders with add modal (date + time text inputs) and delete
 * - Save button (taskRepo.update + background SyncService.pushSync)
 * - Delete task (taskRepo.delete + sync)
 * - Preserved snooze functionality
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  Alert,
  ActivityIndicator,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import relativeTime from 'dayjs/plugin/relativeTime';
import calendar from 'dayjs/plugin/calendar';
import type { Task, Reminder, CreateReminder, ULID } from '@dontforget/shared';
import { ServiceManager } from '../services/ServiceManager';
import { SnoozeUtilities } from '../services/SnoozeUtilities';
import { SyncService } from '../services/SyncService';
import { useUserSettings } from '../contexts/UserSettingsContext';
import { TagStore, type Tag } from '../services/TagStore';
import { TagChip } from '../components/TagChip';
import { TagSelector } from '../components/TagSelector';
import type { RootStackScreenProps } from '../navigation/types';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(relativeTime);
dayjs.extend(calendar);

type Props = RootStackScreenProps<'TaskDetail'>;

const PRIORITY_LABELS: Record<number, string> = { 0: 'Low', 1: 'Normal', 2: 'High' };
const PRIORITY_COLORS: Record<number, string> = {
  0: '#6b7280',
  1: '#3b82f6',
  2: '#ef4444',
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const TaskDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { taskId } = route.params;
  const { timezone: userTimezone } = useUserSettings();

  const serviceManager = ServiceManager.getInstance();
  const taskRepo = serviceManager.getTaskRepo();
  const reminderRepo = serviceManager.getReminderRepo();
  const notificationSchedulingService = serviceManager.getNotificationSchedulingService();

  // ── Remote data ────────────────────────────────────────────────────────────
  const [task, setTask] = useState<Task | null>(null);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [subtasks, setSubtasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // ── Draft edits ────────────────────────────────────────────────────────────
  const [editTitle, setEditTitle] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editPriority, setEditPriority] = useState<0 | 1 | 2>(1);
  const [editDuration, setEditDuration] = useState('');
  const [saving, setSaving] = useState(false);
  const [snoozing, setSnoozing] = useState<string | null>(null);

  // ── Inline subtask ─────────────────────────────────────────────────────────
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [addingSubtask, setAddingSubtask] = useState(false);

  // ── Add-reminder modal ─────────────────────────────────────────────────────
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [reminderDate, setReminderDate] = useState('');
  const [reminderTime, setReminderTime] = useState('');
  const [addingReminder, setAddingReminder] = useState(false);

  // ── Tags ───────────────────────────────────────────────────────────────────
  const [taskTags, setTaskTags] = useState<Tag[]>([]);
  const [showTagSelector, setShowTagSelector] = useState(false);

  // ── Load ───────────────────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);

      const taskResult = await taskRepo.findById(taskId as ULID);
      if (!taskResult.success) {
        setLoadError(`Failed to load task: ${taskResult.error.message}`);
        setLoading(false);
        return;
      }

      const loadedTask = taskResult.data;
      setTask(loadedTask);
      setEditTitle(loadedTask.title);
      setEditNotes(loadedTask.notes ?? '');
      setEditPriority((loadedTask.priority ?? 1) as 0 | 1 | 2);
      setEditDuration(loadedTask.duration != null ? String(loadedTask.duration) : '');

      // Load full Tag objects for the task's stored tagIds.
      if (loadedTask.tagIds && loadedTask.tagIds.length > 0) {
        const allTags = await TagStore.getAll();
        setTaskTags(allTags.filter((t) => loadedTask.tagIds!.includes(t.id)));
      } else {
        setTaskTags([]);
      }

      const remindersResult = await reminderRepo.findByTask(taskId as ULID);
      if (remindersResult.success) {
        setReminders(remindersResult.data);
      }

      // Load subtasks: tasks within the same list that have parentId === taskId
      if (loadedTask.listId) {
        const listTasksResult = await taskRepo.findByList(loadedTask.listId);
        if (listTasksResult.success) {
          setSubtasks(listTasksResult.data.filter((t) => t.parentId === taskId));
        }
      }

      setLoading(false);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unknown error');
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // ── Background sync helper ─────────────────────────────────────────────────
  const syncInBackground = useCallback(
    (updatedTask: Task, updatedReminders: Reminder[]) => {
      SyncService.getInstance()
        .pushSync({
          lists: [],
          tasks: [updatedTask as unknown as Record<string, unknown>],
          reminders: updatedReminders as unknown as Array<Record<string, unknown>>,
        })
        .catch((err) => console.warn('Background sync failed:', err));
    },
    [],
  );

  // ── Save task edits ────────────────────────────────────────────────────────
  const handleSave = useCallback(async () => {
    if (!task) return;
    if (!editTitle.trim()) {
      Alert.alert('Validation', 'Title cannot be empty.');
      return;
    }

    try {
      setSaving(true);
      const durationNum =
        editDuration.trim() !== '' ? parseInt(editDuration.trim(), 10) : undefined;

      const updateResult = await taskRepo.update(task.id, {
        title: editTitle.trim(),
        notes: editNotes.trim() || undefined,
        priority: editPriority,
        duration: durationNum !== undefined && !isNaN(durationNum) ? durationNum : undefined,
      });

      if (!updateResult.success) {
        throw new Error(updateResult.error.message);
      }

      const updatedTask = updateResult.data;
      setTask(updatedTask);
      syncInBackground(updatedTask, reminders);
      Alert.alert('Saved', 'Task updated successfully.');
    } catch (err) {
      Alert.alert('Error', `Failed to save: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setSaving(false);
    }
  }, [task, editTitle, editNotes, editPriority, editDuration, taskRepo, reminders, syncInBackground]);

  // ── Mark done ──────────────────────────────────────────────────────────────
  const handleMarkDone = useCallback(async () => {
    if (!task) return;
    Alert.alert('Mark Done', 'Mark this task as complete?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Mark Done',
        onPress: async () => {
          try {
            const result = await taskRepo.update(task.id, { status: 'done' });
            if (!result.success) throw new Error(result.error.message);
            for (const r of reminders) {
              await notificationSchedulingService.onReminderDeleted(r);
            }
            navigation.goBack();
          } catch (err) {
            Alert.alert('Error', `Failed: ${err instanceof Error ? err.message : 'Unknown'}`);
          }
        },
      },
    ]);
  }, [task, reminders, taskRepo, notificationSchedulingService, navigation]);

  // ── Delete task ────────────────────────────────────────────────────────────
  const handleDeleteTask = useCallback(async () => {
    if (!task) return;
    Alert.alert('Delete Task', 'This will permanently remove the task and all its reminders.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            for (const r of reminders) {
              await notificationSchedulingService.onReminderDeleted(r).catch(() => undefined);
            }
            const result = await taskRepo.delete(task.id);
            if (!result.success) throw new Error(result.error.message);
            SyncService.getInstance()
              .pushSync({
                lists: [],
                tasks: [{ ...(task as unknown as Record<string, unknown>), isDeleted: true }],
                reminders: [],
              })
              .catch(() => undefined);
            navigation.goBack();
          } catch (err) {
            Alert.alert('Error', `Failed to delete: ${err instanceof Error ? err.message : 'Unknown'}`);
          }
        },
      },
    ]);
  }, [task, reminders, taskRepo, notificationSchedulingService, navigation]);

  // ── Snooze ─────────────────────────────────────────────────────────────────
  const handleSnooze = useCallback(
    async (snoozeType: 'SNOOZE_15M' | 'LATER_TODAY' | 'TOMORROW_9AM') => {
      if (!task || reminders.length === 0) {
        Alert.alert('Error', 'No active reminders to snooze');
        return;
      }
      try {
        setSnoozing(snoozeType);
        const now = dayjs().tz(userTimezone);
        const activeReminder = reminders
          .filter((r) => r.type === 'time' && dayjs(r.nextFireTs).isAfter(now))
          .sort((a, b) => dayjs(a.nextFireTs).diff(dayjs(b.nextFireTs)))[0];

        if (!activeReminder) {
          Alert.alert('Info', 'No upcoming reminders to snooze');
          return;
        }

        let newFireTs: string;
        switch (snoozeType) {
          case 'SNOOZE_15M':
            newFireTs = SnoozeUtilities.calculateSnoozeTime('15m', now.toISOString(), userTimezone);
            break;
          case 'LATER_TODAY':
            newFireTs = SnoozeUtilities.calculateSnoozeTime('tonight', now.toISOString(), userTimezone);
            break;
          case 'TOMORROW_9AM':
            newFireTs = SnoozeUtilities.calculateSnoozeTime('tomorrow_morning', now.toISOString(), userTimezone);
            break;
          default:
            throw new Error('Invalid snooze type');
        }

        const updateResult = await reminderRepo.update(
          activeReminder.id,
          { nextFireTs: newFireTs },
          userTimezone,
        );
        if (!updateResult.success) throw new Error(updateResult.error.message);

        await notificationSchedulingService.onReminderUpdated(
          activeReminder,
          updateResult.data,
          { timezone: userTimezone },
        );
        await loadData();

        const fireTime = dayjs(newFireTs).tz(userTimezone);
        Alert.alert('Snoozed', `Reminder rescheduled to ${fireTime.calendar()} at ${fireTime.format('h:mm A')}`);
      } catch (err) {
        Alert.alert('Error', `Snooze failed: ${err instanceof Error ? err.message : 'Unknown'}`);
      } finally {
        setSnoozing(null);
      }
    },
    [task, reminders, userTimezone, reminderRepo, notificationSchedulingService, loadData],
  );

  // ── Subtask toggle ─────────────────────────────────────────────────────────
  const handleToggleSubtask = useCallback(
    async (subtask: Task) => {
      const newStatus = subtask.status === 'done' ? 'pending' : 'done';
      const result = await taskRepo.update(subtask.id, { status: newStatus });
      if (result.success) {
        setSubtasks((prev) => prev.map((t) => (t.id === subtask.id ? result.data : t)));
      }
    },
    [taskRepo],
  );

  // ── Add subtask ────────────────────────────────────────────────────────────
  const handleAddSubtask = useCallback(async () => {
    if (!task || !newSubtaskTitle.trim()) return;
    try {
      setAddingSubtask(true);
      const createResult = await taskRepo.create({
        userId: task.userId,
        listId: task.listId,
        parentId: task.id,
        title: newSubtaskTitle.trim(),
        status: 'pending',
        priority: 1,
        sortOrder: subtasks.length,
      });
      if (!createResult.success) throw new Error(createResult.error.message);
      setSubtasks((prev) => [...prev, createResult.data]);
      setNewSubtaskTitle('');
    } catch (err) {
      Alert.alert('Error', `Failed to add subtask: ${err instanceof Error ? err.message : 'Unknown'}`);
    } finally {
      setAddingSubtask(false);
    }
  }, [task, newSubtaskTitle, subtasks.length, taskRepo]);

  // ── Delete reminder ────────────────────────────────────────────────────────
  const handleDeleteReminder = useCallback(
    async (reminder: Reminder) => {
      Alert.alert('Delete Reminder', 'Remove this reminder?', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await notificationSchedulingService.onReminderDeleted(reminder);
              const result = await reminderRepo.delete(reminder.id);
              if (!result.success) throw new Error(result.error.message);
              setReminders((prev) => prev.filter((r) => r.id !== reminder.id));
            } catch (err) {
              Alert.alert('Error', `Failed to delete reminder: ${err instanceof Error ? err.message : 'Unknown'}`);
            }
          },
        },
      ]);
    },
    [reminderRepo, notificationSchedulingService],
  );

  // ── Add reminder ───────────────────────────────────────────────────────────
  const handleAddReminder = useCallback(async () => {
    if (!task) return;

    const dateTrimmed = reminderDate.trim();
    const timeTrimmed = reminderTime.trim();

    if (!dateTrimmed || !timeTrimmed) {
      Alert.alert('Validation', 'Please enter both a date (YYYY-MM-DD) and time (HH:mm).');
      return;
    }

    const parsed = dayjs.tz(`${dateTrimmed} ${timeTrimmed}`, 'YYYY-MM-DD HH:mm', userTimezone);
    if (!parsed.isValid()) {
      Alert.alert('Validation', 'Invalid date/time. Use YYYY-MM-DD and HH:mm.');
      return;
    }

    const whenTs = parsed.toISOString() as string & { _brand: 'ISODateTime' };

    try {
      setAddingReminder(true);
      const newReminder: CreateReminder = {
        taskId: task.id,
        type: 'time',
        whenTs,
        nextFireTs: whenTs,
      };

      const createResult = await reminderRepo.create(newReminder, userTimezone);
      if (!createResult.success) throw new Error(createResult.error.message);

      const created = createResult.data;
      await notificationSchedulingService.onReminderCreated(created, { timezone: userTimezone });

      setReminders((prev) => [...prev, created]);
      setReminderDate('');
      setReminderTime('');
      setShowReminderModal(false);
    } catch (err) {
      Alert.alert('Error', `Failed to add reminder: ${err instanceof Error ? err.message : 'Unknown'}`);
    } finally {
      setAddingReminder(false);
    }
  }, [task, reminderDate, reminderTime, userTimezone, reminderRepo, notificationSchedulingService]);

  // ── Update tag assignments ─────────────────────────────────────────────────
  const handleTagsConfirmed = useCallback(
    async (newTags: Tag[]) => {
      if (!task) return;
      setShowTagSelector(false);
      setTaskTags(newTags);
      try {
        const updateResult = await taskRepo.update(task.id, {
          tagIds: newTags.map((t) => t.id),
        });
        if (updateResult.success) {
          setTask(updateResult.data);
          syncInBackground(updateResult.data, reminders);
        }
      } catch (err) {
        console.warn('Failed to save tag changes:', err);
      }
    },
    [task, taskRepo, reminders, syncInBackground],
  );

  const handleRemoveTag = useCallback(
    async (tagId: string) => {
      if (!task) return;
      const newTags = taskTags.filter((t) => t.id !== tagId);
      setTaskTags(newTags);
      try {
        const updateResult = await taskRepo.update(task.id, {
          tagIds: newTags.map((t) => t.id),
        });
        if (updateResult.success) {
          setTask(updateResult.data);
          syncInBackground(updateResult.data, reminders);
        }
      } catch (err) {
        console.warn('Failed to remove tag:', err);
      }
    },
    [task, taskTags, taskRepo, reminders, syncInBackground],
  );

  // ── Format fire time ───────────────────────────────────────────────────────
  const formatFireTime = (fireTs: string) => {
    const fireTime = dayjs(fireTs).tz(userTimezone);
    const isUpcoming = fireTime.isAfter(dayjs());
    return isUpcoming
      ? `${fireTime.calendar()} — ${fireTime.format('h:mm A')}`
      : `Overdue ${fireTime.fromNow()} — ${fireTime.format('MMM D, h:mm A')}`;
  };

  // ── Loading / error states ─────────────────────────────────────────────────
  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text style={styles.loadingText}>Loading task…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loadError || !task) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContent}>
          <Text style={styles.errorText}>{loadError ?? 'Task not found'}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadData}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const activeReminders = reminders.filter(
    (r) => r.type === 'time' && dayjs(r.nextFireTs).isAfter(dayjs()),
  );
  const hasActiveReminders = activeReminders.length > 0;

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Header ─────────────────────────────────────────────── */}
          <View style={styles.header}>
            <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
              <Text style={styles.backButtonText}>← Back</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveButton, saving && styles.saveButtonDisabled]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.saveButtonText}>Save</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* ── Title ──────────────────────────────────────────────── */}
          <View style={styles.section}>
            <Text style={styles.fieldLabel}>Title</Text>
            <TextInput
              style={styles.titleInput}
              value={editTitle}
              onChangeText={setEditTitle}
              placeholder="Task title"
              placeholderTextColor="#9ca3af"
              multiline
              returnKeyType="done"
            />
          </View>

          {/* ── Notes ──────────────────────────────────────────────── */}
          <View style={styles.section}>
            <Text style={styles.fieldLabel}>Notes</Text>
            <TextInput
              style={styles.notesInput}
              value={editNotes}
              onChangeText={setEditNotes}
              placeholder="Add notes…"
              placeholderTextColor="#9ca3af"
              multiline
              textAlignVertical="top"
            />
          </View>

          {/* ── Priority ───────────────────────────────────────────── */}
          <View style={styles.section}>
            <Text style={styles.fieldLabel}>Priority</Text>
            <View style={styles.priorityRow}>
              {([0, 1, 2] as const).map((p) => (
                <TouchableOpacity
                  key={p}
                  style={[
                    styles.priorityButton,
                    editPriority === p && { backgroundColor: PRIORITY_COLORS[p] },
                  ]}
                  onPress={() => setEditPriority(p)}
                >
                  <Text
                    style={[
                      styles.priorityButtonText,
                      editPriority === p && styles.priorityButtonTextActive,
                    ]}
                  >
                    {PRIORITY_LABELS[p]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* ── Duration ───────────────────────────────────────────── */}
          <View style={styles.section}>
            <Text style={styles.fieldLabel}>Duration (minutes)</Text>
            <TextInput
              style={styles.durationInput}
              value={editDuration}
              onChangeText={setEditDuration}
              placeholder="e.g. 30"
              placeholderTextColor="#9ca3af"
              keyboardType="number-pad"
              returnKeyType="done"
            />
            {editDuration.trim() !== '' && !isNaN(parseInt(editDuration, 10)) && (
              <Text style={styles.durationHint}>{editDuration} min</Text>
            )}
          </View>

          {/* ── Labels ─────────────────────────────────────────────── */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Labels ({taskTags.length})</Text>
              <TouchableOpacity
                style={styles.addReminderButton}
                onPress={() => setShowTagSelector(true)}
              >
                <Text style={styles.addReminderButtonText}>＋ Add</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.tagsChipsRow}>
              {taskTags.map((tag) => (
                <TagChip
                  key={tag.id}
                  tag={tag}
                  onRemove={() => handleRemoveTag(tag.id)}
                />
              ))}
            </View>
            {taskTags.length === 0 && (
              <Text style={styles.emptyText}>No labels</Text>
            )}
          </View>

          {/* ── Subtasks ───────────────────────────────────────────── */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Subtasks ({subtasks.length})</Text>
            {subtasks.map((sub) => (
              <View key={sub.id} style={styles.subtaskRow}>
                <TouchableOpacity
                  style={styles.subtaskCheckbox}
                  onPress={() => handleToggleSubtask(sub)}
                >
                  <Text style={styles.subtaskCheckboxText}>
                    {sub.status === 'done' ? '✅' : '⬜'}
                  </Text>
                </TouchableOpacity>
                <Text
                  style={[
                    styles.subtaskTitle,
                    sub.status === 'done' && styles.subtaskTitleDone,
                  ]}
                >
                  {sub.title}
                </Text>
              </View>
            ))}
            {/* Inline add subtask */}
            <View style={styles.addSubtaskRow}>
              <TextInput
                style={styles.addSubtaskInput}
                value={newSubtaskTitle}
                onChangeText={setNewSubtaskTitle}
                placeholder="New subtask…"
                placeholderTextColor="#9ca3af"
                returnKeyType="done"
                onSubmitEditing={handleAddSubtask}
              />
              <TouchableOpacity
                style={[styles.addSubtaskButton, addingSubtask && styles.addSubtaskButtonDisabled]}
                onPress={handleAddSubtask}
                disabled={addingSubtask || !newSubtaskTitle.trim()}
              >
                {addingSubtask ? (
                  <ActivityIndicator size="small" color="#3b82f6" />
                ) : (
                  <Text style={styles.addSubtaskButtonText}>＋</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* ── Reminders ──────────────────────────────────────────── */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Reminders ({reminders.length})</Text>
              <TouchableOpacity
                style={styles.addReminderButton}
                onPress={() => setShowReminderModal(true)}
              >
                <Text style={styles.addReminderButtonText}>＋ Add</Text>
              </TouchableOpacity>
            </View>
            {reminders.map((reminder) => (
              <View key={reminder.id} style={styles.reminderRow}>
                <View style={styles.reminderInfo}>
                  <Text style={styles.reminderIcon}>
                    {reminder.type === 'time' ? '⏰' : '📍'}
                  </Text>
                  <Text style={styles.reminderText}>{formatFireTime(reminder.nextFireTs)}</Text>
                </View>
                <TouchableOpacity
                  style={styles.deleteReminderButton}
                  onPress={() => handleDeleteReminder(reminder)}
                >
                  <Text style={styles.deleteReminderButtonText}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}
            {reminders.length === 0 && (
              <Text style={styles.emptyText}>No reminders yet</Text>
            )}
          </View>

          {/* ── Snooze (only when active reminders exist) ──────────── */}
          {hasActiveReminders && task.status !== 'done' && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Snooze</Text>
              <View style={styles.snoozeRow}>
                {(
                  [
                    ['SNOOZE_15M', '⏰ 15 min'],
                    ['LATER_TODAY', '🌅 7pm'],
                    ['TOMORROW_9AM', '🌄 Tomorrow 9am'],
                  ] as const
                ).map(([type, label]) => (
                  <TouchableOpacity
                    key={type}
                    style={[
                      styles.snoozeButton,
                      snoozing === type && styles.snoozeButtonActive,
                    ]}
                    onPress={() => handleSnooze(type)}
                    disabled={snoozing !== null}
                  >
                    {snoozing === type ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.snoozeButtonText}>{label}</Text>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* ── Meta info ──────────────────────────────────────────── */}
          <View style={styles.section}>
            <Text style={styles.metaText}>Created {dayjs(task.createdAt).fromNow()}</Text>
            <Text style={styles.metaText}>Updated {dayjs(task.updatedAt).fromNow()}</Text>
            {task.status === 'done' && (
              <Text style={[styles.metaText, styles.metaDone]}>✅ Completed</Text>
            )}
          </View>

          {/* ── Action buttons ─────────────────────────────────────── */}
          <View style={styles.actionSection}>
            {task.status !== 'done' && (
              <TouchableOpacity style={styles.markDoneButton} onPress={handleMarkDone}>
                <Text style={styles.markDoneButtonText}>✓ Mark as Done</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.deleteButton} onPress={handleDeleteTask}>
              <Text style={styles.deleteButtonText}>🗑 Delete Task</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── Add Reminder Modal ──────────────────────────────────────────── */}
      <Modal
        visible={showReminderModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowReminderModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add Reminder</Text>

            <Text style={styles.modalLabel}>Date (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.modalInput}
              value={reminderDate}
              onChangeText={setReminderDate}
              placeholder="2026-05-21"
              placeholderTextColor="#9ca3af"
              keyboardType="numbers-and-punctuation"
              autoCapitalize="none"
            />

            <Text style={styles.modalLabel}>Time (HH:mm, 24h)</Text>
            <TextInput
              style={styles.modalInput}
              value={reminderTime}
              onChangeText={setReminderTime}
              placeholder="09:00"
              placeholderTextColor="#9ca3af"
              keyboardType="numbers-and-punctuation"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancel}
                onPress={() => {
                  setShowReminderModal(false);
                  setReminderDate('');
                  setReminderTime('');
                }}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalConfirm, addingReminder && styles.modalConfirmDisabled]}
                onPress={handleAddReminder}
                disabled={addingReminder}
              >
                {addingReminder ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.modalConfirmText}>Add Reminder</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <TagSelector
        visible={showTagSelector}
        initialSelected={taskTags.map((t) => t.id)}
        onConfirm={handleTagsConfirmed}
        onClose={() => setShowTagSelector(false)}
      />
    </SafeAreaView>
  );
};

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: '#f9fafb' },
  scrollView: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  centerContent: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  backButton: { padding: 8 },
  backButtonText: { fontSize: 16, color: '#3b82f6' },
  saveButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    minWidth: 60,
    alignItems: 'center',
  },
  saveButtonDisabled: { backgroundColor: '#93c5fd' },
  saveButtonText: { color: '#fff', fontWeight: '600', fontSize: 15 },

  // Sections
  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#1f2937', marginBottom: 8 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    textTransform: 'uppercase',
    marginBottom: 6,
  },

  // Title input
  titleInput: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    paddingBottom: 6,
    minHeight: 36,
  },

  // Notes input
  notesInput: {
    fontSize: 15,
    color: '#374151',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 10,
    minHeight: 80,
  },

  // Priority
  priorityRow: { flexDirection: 'row', gap: 8 },
  priorityButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#e5e7eb',
    backgroundColor: '#f9fafb',
  },
  priorityButtonText: { fontSize: 14, fontWeight: '600', color: '#374151' },
  priorityButtonTextActive: { color: '#fff' },

  // Duration
  durationInput: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 10,
    fontSize: 15,
    color: '#111827',
    width: 120,
  },
  durationHint: { marginTop: 4, fontSize: 12, color: '#6b7280' },

  // Subtasks
  subtaskRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  subtaskCheckbox: { marginRight: 10 },
  subtaskCheckboxText: { fontSize: 18 },
  subtaskTitle: { fontSize: 15, color: '#374151', flex: 1 },
  subtaskTitleDone: { textDecorationLine: 'line-through', color: '#9ca3af' },
  addSubtaskRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 8 },
  addSubtaskInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 8,
    fontSize: 14,
    color: '#111827',
  },
  addSubtaskButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addSubtaskButtonDisabled: { opacity: 0.5 },
  addSubtaskButtonText: { fontSize: 18, color: '#3b82f6', fontWeight: '700' },

  // Reminders
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  reminderInfo: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  reminderIcon: { fontSize: 16, marginRight: 8 },
  reminderText: { fontSize: 14, color: '#374151', flex: 1 },
  deleteReminderButton: { padding: 6 },
  deleteReminderButtonText: { fontSize: 14, color: '#ef4444' },
  addReminderButton: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    backgroundColor: '#eff6ff',
    borderRadius: 8,
  },
  addReminderButtonText: { fontSize: 14, color: '#3b82f6', fontWeight: '600' },
  emptyText: { fontSize: 14, color: '#9ca3af', fontStyle: 'italic' },

  // Snooze
  snoozeRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  snoozeButton: {
    flex: 1,
    minWidth: 90,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: '#1f2937',
    alignItems: 'center',
  },
  snoozeButtonActive: { backgroundColor: '#374151' },
  snoozeButtonText: { color: '#fff', fontSize: 13, fontWeight: '500' },

  // Meta
  metaText: { fontSize: 12, color: '#9ca3af', marginBottom: 2 },
  metaDone: { color: '#16a34a', fontWeight: '600' },

  // Action buttons
  actionSection: { gap: 10, marginTop: 4 },
  markDoneButton: {
    backgroundColor: '#16a34a',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  markDoneButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  deleteButton: {
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#ef4444',
  },
  deleteButtonText: { color: '#ef4444', fontSize: 16, fontWeight: '600' },

  // Loading / Error
  loadingText: { marginTop: 12, fontSize: 15, color: '#6b7280' },
  errorText: { fontSize: 15, color: '#ef4444', textAlign: 'center', marginBottom: 16 },
  retryButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryButtonText: { color: '#fff', fontSize: 15, fontWeight: '600' },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 16 },
  modalLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 10,
    fontSize: 15,
    color: '#111827',
    marginBottom: 12,
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  modalCancel: {
    flex: 1,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    alignItems: 'center',
  },
  modalCancelText: { fontSize: 15, color: '#374151', fontWeight: '600' },
  modalConfirm: {
    flex: 2,
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#3b82f6',
    alignItems: 'center',
  },
  modalConfirmDisabled: { backgroundColor: '#93c5fd' },
  modalConfirmText: { color: '#fff', fontSize: 15, fontWeight: '700' },

  // Tags
  tagsChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 4,
  },
});
