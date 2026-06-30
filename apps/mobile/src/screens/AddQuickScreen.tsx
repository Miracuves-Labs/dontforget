import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import {
  TaskCreationService,
  type TaskCreationOptions,
} from '../services/TaskCreationService';
import { ServiceManager } from '../services/ServiceManager';
import { generateULID, now, ULIDSchema } from '@dontforget/shared';
import type { ISODateTime, ULID } from '@dontforget/shared';
import type { RootStackScreenProps } from '../navigation/types';
import { voiceService } from '../services/VoiceService';
import { contextPermissionManager } from '../services/ContextPermissionManager';
import type {
  VoiceState,
  VoiceRecognitionResult,
} from '../services/VoiceService';
import { useAuth } from '../contexts/AuthContext';
import { useUserSettings } from '../contexts/UserSettingsContext';
import { settingsStore } from '../data/SettingsStore';
import type { Tag } from '../services/TagStore';
import { TagChip } from '../components/TagChip';
import { TagSelector } from '../components/TagSelector';

type Props = RootStackScreenProps<'AddQuick'>;

interface ParsedPreview {
  task: {
    title: string;
    priority: number;
    dueDate?: ISODateTime;
    confidenceScore: number;
    confidenceFlags: {
      needsConfirmation: boolean;
      isAmbiguousTime: boolean;
      isIncomplete: boolean;
    };
  };
  reminder?: {
    whenTs: ISODateTime;
    repeatRule?: string;
    nextOccurrences: ISODateTime[];
    confidenceScore: number;
    confidenceFlags: {
      needsConfirmation: boolean;
      isAmbiguousTime: boolean;
      isIncomplete: boolean;
    };
  };
}

export const AddQuickScreen: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { timezone } = useUserSettings();
  const [reminderText, setReminderText] = useState('');
  const [preview, setPreview] = useState<ParsedPreview | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [taskCreationService, setTaskCreationService] =
    useState<TaskCreationService | null>(null);

  // Tag state
  const [selectedTags, setSelectedTags] = useState<Tag[]>([]);
  const [showTagSelector, setShowTagSelector] = useState(false);

  // Voice input state
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [partialTranscript, setPartialTranscript] = useState('');
  const [hasVoicePermission, setHasVoicePermission] = useState(false);

  // Initialize services
  useEffect(() => {
    const initServices = async () => {
      try {
        const serviceManager = ServiceManager.getInstance({
          timezone,
        });

        // Initialize services (including notifications)
        await serviceManager.initialize({
          timezone,
        });

        const service = serviceManager.getTaskCreationService();
        setTaskCreationService(service);

        // Initialize voice service
        await voiceService.initialize();

        // Check voice permissions
        const permissions =
          await contextPermissionManager.checkAllPermissions();
        if (permissions.success) {
          setHasVoicePermission(permissions.data.voice.canUseVoice);
        }

        // Set up voice callbacks
        voiceService.setCallbacks({
          onVoiceStart: () => setVoiceState('listening'),
          onVoiceEnd: () => {
            if (voiceState !== 'error') {
              setVoiceState('idle');
            }
            setPartialTranscript('');
          },
          onSpeechResults: (result: VoiceRecognitionResult) => {
            setReminderText(result.transcript);
            setVoiceState('idle');
            setPartialTranscript('');
          },
          onSpeechError: (error: string) => {
            setVoiceState('error');
            setPartialTranscript('');
            Alert.alert('Voice Recognition Error', error);
            setTimeout(() => setVoiceState('idle'), 2000);
          },
          onPartialResults: (partial: string) => {
            setPartialTranscript(partial);
          },
        });
      } catch (error) {
        console.error('Failed to initialize services:', error);
      }
    };

    void initServices();

    // Cleanup on unmount
    return () => {
      voiceService.clearCallbacks();
    };
  }, []);

  // Parse input in real-time with debouncing
  useEffect(() => {
    if (!taskCreationService || !reminderText.trim()) {
      setPreview(null);
      return;
    }

    const timeoutId = setTimeout(() => {
      void (async () => {
        setIsLoading(true);
        try {
          const result = await taskCreationService.previewCreation(
            reminderText,
            timezone,
          );
          if (result.success && result.preview) {
            setPreview(result.preview);
          } else {
            setPreview(null);
          }
        } catch (error) {
          console.error('Preview error:', error);
          setPreview(null);
        } finally {
          setIsLoading(false);
        }
      })();
    }, 500); // 500ms debounce

    return () => clearTimeout(timeoutId);
  }, [reminderText, taskCreationService, timezone]);

  const resolveUserId = (): ULID => {
    if (user) {
      const parsedUserId = ULIDSchema.safeParse(user.id);
      if (parsedUserId.success) {
        return parsedUserId.data;
      }

      console.warn(
        'Authenticated user id is not a valid ULID, falling back to guest id',
      );
    }

    const storedGuestId = settingsStore.getUserId();
    if (storedGuestId) {
      return storedGuestId;
    }

    const newGuestId = generateULID();
    settingsStore.setUserId(newGuestId);
    return newGuestId;
  };

  const handleSave = async (): Promise<void> => {
    if (reminderText.trim().length === 0) {
      Alert.alert('Error', 'Please enter a reminder');
      return;
    }

    if (!taskCreationService) {
      Alert.alert('Error', 'Service not initialized');
      return;
    }

    setIsSaving(true);
    try {
      const userId = resolveUserId();
      const options: TaskCreationOptions = {
        timezone,
        userId,
        currentTime: now(),
      };

      const result = await taskCreationService.createFromNaturalLanguage(
        reminderText,
        options,
      );

 if (result.success) {
   if (result.taskConfidence?.confidenceFlags?.needsConfirmation) {
     Alert.alert(
       'Low confidence',
       'The parsed task has low confidence. Continue anyway?',
       [
         { text: 'Continue', onPress: () => {
             Alert.alert('Success', 'Task created successfully!', [{ text: 'OK', onPress: () => navigation.goBack() }]);
           }
         },
         { text: 'Edit', onPress: () => navigation.goBack() },
       ]
     );
   } else {
     Alert.alert('Success', 'Task created successfully!', [{ text: 'OK', onPress: () => navigation.goBack() }]);
   }
} else {
   Alert.alert('Error', result.error || 'Failed to create task');
}
    } catch (error) {
      console.error('Save error:', error);
      Alert.alert('Error', 'An unexpected error occurred');
    } finally {
      setIsSaving(false);
    }
  };

  // Voice input methods
  const startVoiceInput = async () => {
    const permissionStatus = await voiceService.checkPermissions();
    if (
      permissionStatus.microphone === 'blocked' ||
      permissionStatus.speechRecognition === 'blocked'
    ) {
      contextPermissionManager.handleBlockedPermissions('voice');
      return;
    }

    if (!hasVoicePermission) {
      const result =
        await contextPermissionManager.requestFeaturePermissions('voice');
      if (!result.success || !result.data) {
        const refreshedStatus = await voiceService.checkPermissions();
        if (
          refreshedStatus.microphone === 'blocked' ||
          refreshedStatus.speechRecognition === 'blocked'
        ) {
          contextPermissionManager.handleBlockedPermissions('voice');
          return;
        }

        contextPermissionManager.showPermissionRationale('voice');
        return;
      }
      setHasVoicePermission(true);
    }

    try {
      setPartialTranscript('');
      const result = await voiceService.startListening({
        language: 'en-US',
        partialResults: true,
      });

      if (!result.success) {
        Alert.alert(
          'Voice Error',
          result.error?.message || 'Failed to start voice recognition',
        );
      }
    } catch (error) {
      console.error('Voice start error:', error);
      Alert.alert('Voice Error', 'Failed to start voice recognition');
    }
  };

  const stopVoiceInput = async () => {
    try {
      await voiceService.stopListening();
    } catch (error) {
      console.error('Voice stop error:', error);
    }
  };

  const cancelVoiceInput = async () => {
    try {
      await voiceService.cancelListening();
      setPartialTranscript('');
    } catch (error) {
      console.error('Voice cancel error:', error);
    }
  };

  const getVoiceButtonStyle = () => {
    switch (voiceState) {
      case 'listening':
        return [styles.voiceButton, styles.voiceButtonListening];
      case 'processing':
        return [styles.voiceButton, styles.voiceButtonProcessing];
      case 'error':
        return [styles.voiceButton, styles.voiceButtonError];
      default:
        return [styles.voiceButton];
    }
  };

  const getVoiceButtonText = () => {
    switch (voiceState) {
      case 'listening':
        return '🎤';
      case 'processing':
        return '⏳';
      case 'error':
        return '❌';
      default:
        return '🎤';
    }
  };

  const handleVoiceButtonPress = () => {
    if (voiceState === 'listening') {
      void stopVoiceInput();
    } else if (voiceState === 'processing') {
      void cancelVoiceInput();
    } else {
      void startVoiceInput();
    }
  };

  const formatDateTime = (dateTime: ISODateTime): string => {
    const date = new Date(dateTime);
    const now = new Date();

    // If it's today, show time only
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
      });
    }

    // If it's tomorrow
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    if (date.toDateString() === tomorrow.toDateString()) {
      return `Tomorrow at ${date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
    }

    // Otherwise show full date
    return date.toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const getPriorityLabel = (priority: number): string => {
    switch (priority) {
      case 0:
        return 'Low';
      case 1:
        return 'Normal';
      case 2:
        return 'High';
      default:
        return 'Normal';
    }
  };

  const getPriorityColor = (priority: number): string => {
    switch (priority) {
      case 0:
        return '#10b981'; // green
      case 1:
        return '#3b82f6'; // blue
      case 2:
        return '#ef4444'; // red
      default:
        return '#3b82f6';
    }
  };

  const getConfidenceColor = (score: number): string => {
    // Map confidence score (0-1) to colors: red (low), yellow (medium), green (high)
    if (score < 0.5) {
      return '#ef4444'; // red
    } else if (score < 0.8) {
      return '#f59e0b'; // yellow
    } else {
      return '#10b981'; // green
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Quick Add</Text>
        <Text style={styles.subtitle}>
          Describe your task naturally - I'll understand dates, times, and
          priorities
        </Text>

        <View style={styles.inputContainer}>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.textInput}
              placeholder={
                voiceState === 'listening'
                  ? 'Listening...'
                  : 'e.g., Dentist Fri 3pm, Call mom in 2 hours, Pay rent on 1st every month'
              }
              value={
                voiceState === 'listening' ? partialTranscript : reminderText
              }
              onChangeText={setReminderText}
              multiline
              textAlignVertical="top"
              autoFocus={voiceState !== 'listening'}
              editable={voiceState !== 'listening'}
            />

            <TouchableOpacity
              style={getVoiceButtonStyle()}
              onPress={handleVoiceButtonPress}
              disabled={voiceState === 'processing'}
            >
              <Text style={styles.voiceButtonText}>{getVoiceButtonText()}</Text>
            </TouchableOpacity>
          </View>

          {voiceState === 'listening' && partialTranscript && (
            <View style={styles.partialTranscriptContainer}>
              <Text style={styles.partialTranscriptText}>
                "{partialTranscript}"
              </Text>
              <TouchableOpacity
                style={styles.cancelVoiceButton}
                onPress={cancelVoiceInput}
              >
                <Text style={styles.cancelVoiceText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          )}

          {isLoading && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#3b82f6" />
            </View>
          )}
        </View>

        {/* Tags */}
        <View style={styles.tagsSection}>
          <View style={styles.tagsHeader}>
            <Text style={styles.tagsLabel}>Labels</Text>
            <TouchableOpacity
              style={styles.addTagButton}
              onPress={() => setShowTagSelector(true)}
            >
              <Text style={styles.addTagButtonText}>＋ Add</Text>
            </TouchableOpacity>
          </View>
          {selectedTags.length > 0 && (
            <View style={styles.tagsChipsRow}>
              {selectedTags.map((tag) => (
                <TagChip
                  key={tag.id}
                  tag={tag}
                  onRemove={() =>
                    setSelectedTags((prev) => prev.filter((t) => t.id !== tag.id))
                  }
                />
              ))}
            </View>
          )}
        </View>

        {/* Live Preview */}
        {preview && (
          <View style={styles.previewContainer}>
            <Text style={styles.previewTitle}>Preview</Text>

            <View style={styles.previewCard}>
              <View style={styles.taskPreview}>
                <Text style={styles.taskTitle}>{preview.task.title}</Text>
                <View style={styles.taskMeta}>
                  <View
                    style={[
                      styles.priorityBadge,
                      {
                        backgroundColor: getPriorityColor(
                          preview.task.priority,
                        ),
                      },
                    ]}
                  >
                    <Text style={styles.priorityText}>
                      {getPriorityLabel(preview.task.priority)}
                    </Text>
                  </View>
                  <View style={styles.confidenceBadgeContainer}>
                    <View
                      style={[
                        styles.confidenceBadge,
                        {
                          backgroundColor: getConfidenceColor(
                            preview.task.confidenceScore,
                          ),
                        },
                      ]}
                    >
                      <Text style={styles.confidenceText}>
                        {Math.round(preview.task.confidenceScore * 100)}%
                      </Text>
                    </View>
                    {preview.task.confidenceFlags.needsConfirmation && (
                      <Text style={styles.confidenceFlagText}>
                        ⚠️ Review needed
                      </Text>
                    )}
                  </View>
                  {preview.task.dueDate && (
                    <Text style={styles.dueDateText}>
                      Due: {formatDateTime(preview.task.dueDate)}
                    </Text>
                  )}
                </View>
              </View>

              {preview.reminder && (
                <View style={styles.reminderPreview}>
                  <Text style={styles.reminderTitle}>📅 Reminder</Text>
                  <Text style={styles.reminderTime}>
                    {formatDateTime(preview.reminder.whenTs)}
                  </Text>
                  <View style={styles.confidenceBadgeContainer}>
                    <View
                      style={[
                        styles.confidenceBadge,
                        {
                          backgroundColor: getConfidenceColor(
                            preview.reminder.confidenceScore,
                          ),
                        },
                      ]}
                    >
                      <Text style={styles.confidenceText}>
                        {Math.round(preview.reminder.confidenceScore * 100)}%
                      </Text>
                    </View>
                    {preview.reminder.confidenceFlags.needsConfirmation && (
                      <Text style={styles.confidenceFlagText}>
                        ⚠️ Review needed
                      </Text>
                    )}
                  </View>
                  {preview.reminder.repeatRule && (
                    <Text style={styles.reminderRepeat}>🔄 Repeating</Text>
                  )}
                  {preview.reminder.nextOccurrences.length > 1 && (
                    <View style={styles.upcomingContainer}>
                      <Text style={styles.upcomingTitle}>
                        Next few reminders:
                      </Text>
                      {preview.reminder.nextOccurrences
                        .slice(0, 3)
                        .map((occurrence, index) => (
                          <Text key={index} style={styles.upcomingItem}>
                            • {formatDateTime(occurrence)}
                          </Text>
                        ))}
                    </View>
                  )}
                </View>
              )}
            </View>
          </View>
        )}

        {/* Example suggestions when no input */}
        {!reminderText.trim() && (
          <View style={styles.examplesContainer}>
            <Text style={styles.examplesTitle}>Try these examples:</Text>
            <TouchableOpacity
              style={styles.exampleItem}
              onPress={() =>
                setReminderText('Dentist appointment Friday at 3pm')
              }
            >
              <Text style={styles.exampleText}>
                Dentist appointment Friday at 3pm
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.exampleItem}
              onPress={() => setReminderText('Call mom in 2 hours')}
            >
              <Text style={styles.exampleText}>Call mom in 2 hours</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.exampleItem}
              onPress={() => setReminderText('Pay rent on the 1st every month')}
            >
              <Text style={styles.exampleText}>
                Pay rent on the 1st every month
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.exampleItem}
              onPress={() =>
                setReminderText('Important meeting tomorrow at 9am')
              }
            >
              <Text style={styles.exampleText}>
                Important meeting tomorrow at 9am
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={[styles.button, styles.cancelButton]}
            onPress={() => navigation.goBack()}
            disabled={isSaving}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.button,
              styles.saveButton,
              (!reminderText.trim() || isSaving) && styles.disabledButton,
            ]}
            onPress={handleSave}
            disabled={!reminderText.trim() || isSaving}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.saveButtonText}>Create Task</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      <TagSelector
        visible={showTagSelector}
        initialSelected={selectedTags.map((t) => t.id)}
        onConfirm={(tags) => {
          setSelectedTags(tags);
          setShowTagSelector(false);
        }}
        onClose={() => setShowTagSelector(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#f8fafc',
    flex: 1,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  title: {
    color: '#1f2937',
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subtitle: {
    color: '#6b7280',
    fontSize: 16,
    lineHeight: 22,
    marginBottom: 32,
  },
  inputContainer: {
    marginBottom: 20,
    position: 'relative',
  },
  textInput: {
    backgroundColor: '#fff',
    borderColor: '#d1d5db',
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    fontSize: 16,
    minHeight: 120,
    padding: 16,
    textAlignVertical: 'top',
  },
  loadingContainer: {
    position: 'absolute',
    right: 12,
    top: 12,
  },
  previewContainer: {
    marginBottom: 24,
  },
  previewTitle: {
    color: '#1f2937',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  previewCard: {
    backgroundColor: '#fff',
    borderColor: '#e5e7eb',
    borderRadius: 12,
    borderWidth: 1,
    elevation: 2,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  taskPreview: {
    marginBottom: 12,
  },
  taskTitle: {
    color: '#1f2937',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  taskMeta: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  priorityBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  priorityText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  confidenceBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  confidenceBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  confidenceText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  confidenceFlagText: {
    color: '#f59e0b',
    fontSize: 12,
    fontStyle: 'italic',
  },
  dueDateText: {
    color: '#6b7280',
    fontSize: 14,
  },
  reminderPreview: {
    borderTopColor: '#e5e7eb',
    borderTopWidth: 1,
    paddingTop: 12,
  },
  reminderTitle: {
    color: '#1f2937',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  reminderTime: {
    color: '#6b7280',
    fontSize: 14,
    marginBottom: 4,
  },
  reminderRepeat: {
    color: '#10b981',
    fontSize: 12,
    marginBottom: 8,
  },
  upcomingContainer: {
    marginTop: 4,
  },
  upcomingTitle: {
    color: '#6b7280',
    fontSize: 12,
    marginBottom: 4,
  },
  upcomingItem: {
    color: '#6b7280',
    fontSize: 12,
    marginLeft: 8,
  },
  examplesContainer: {
    marginBottom: 32,
  },
  examplesTitle: {
    color: '#1f2937',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  exampleItem: {
    backgroundColor: '#fff',
    borderColor: '#e5e7eb',
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 8,
    padding: 12,
  },
  exampleText: {
    color: '#6b7280',
    fontSize: 14,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
    marginTop: 'auto',
  },
  button: {
    alignItems: 'center',
    borderRadius: 12,
    flex: 1,
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  saveButton: {
    backgroundColor: '#10b981',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  cancelButton: {
    backgroundColor: '#e5e7eb',
  },
  cancelButtonText: {
    color: '#374151',
    fontSize: 16,
    fontWeight: '500',
  },
  disabledButton: {
    opacity: 0.6,
  },
  // Voice input styles
  inputRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 12,
  },
  voiceButton: {
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    borderColor: '#d1d5db',
    borderRadius: 24,
    borderWidth: 1,
    height: 48,
    justifyContent: 'center',
    marginTop: 8,
    width: 48,
  },
  voiceButtonListening: {
    backgroundColor: '#fef3c7',
    borderColor: '#f59e0b',
  },
  voiceButtonProcessing: {
    backgroundColor: '#dbeafe',
    borderColor: '#3b82f6',
  },
  voiceButtonError: {
    backgroundColor: '#fecaca',
    borderColor: '#ef4444',
  },
  voiceButtonText: {
    fontSize: 20,
  },
  partialTranscriptContainer: {
    alignItems: 'center',
    backgroundColor: '#f0f8ff',
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    padding: 12,
  },
  partialTranscriptText: {
    color: '#1f2937',
    flex: 1,
    fontSize: 14,
    fontStyle: 'italic',
    marginRight: 12,
  },
  cancelVoiceButton: {
    backgroundColor: '#ef4444',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  cancelVoiceText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  tagsSection: {
    marginBottom: 16,
  },
  tagsHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  tagsLabel: {
    color: '#374151',
    fontSize: 14,
    fontWeight: '600',
  },
  addTagButton: {
    backgroundColor: '#eff6ff',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  addTagButtonText: {
    color: '#3b82f6',
    fontSize: 13,
    fontWeight: '600',
  },
  tagsChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
