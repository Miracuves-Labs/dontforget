import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { databaseManager } from '../data/database';
import { settingsStore } from '../data/SettingsStore';
import { ListRepo } from '../data/repos/ListRepo';
import { TaskRepo } from '../data/repos/TaskRepo';
import { ReminderRepo } from '../data/repos/ReminderRepo';
import { generateULID, now, createRRule } from '@dontforget/shared';
import { ServiceManager } from '../services/ServiceManager';
import type { RootStackScreenProps } from '../navigation/types';

type Props = RootStackScreenProps<'DevStore'>;

interface DatabaseStats {
  users: number;
  lists: number;
  tasks: number;
  reminders: number;
  devices: number;
}

export const DevStoreScreen: React.FC<Props> = ({ navigation }) => {
  const [stats, setStats] = useState<DatabaseStats | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const listRepo = new ListRepo();
  const taskRepo = new TaskRepo();
  const reminderRepo = new ReminderRepo();

  const loadStats = async () => {
    try {
      const dbStats = await databaseManager.getStats();
      setStats(dbStats);
    } catch (error) {
      console.error('Failed to load stats:', error);
      Alert.alert('Error', 'Failed to load database statistics');
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadStats();
    setIsRefreshing(false);
  };

  const handleResetDatabase = () => {
    Alert.alert(
      'Reset Database',
      'This will delete ALL data in the local database. This action cannot be undone. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setIsLoading(true);
              try {
                await databaseManager.resetDatabase();
                settingsStore.reset();
                await loadStats();
                Alert.alert('Success', 'Database has been reset');
              } catch (error) {
                console.error('Failed to reset database:', error);
                Alert.alert('Error', 'Failed to reset database');
              } finally {
                setIsLoading(false);
              }
            })();
          },
        },
      ]
    );
  };

  const handleCreateSampleData = async () => {
    setIsLoading(true);
    try {
      const userId = generateULID();
      
      // Set user in settings
      settingsStore.setUserId(userId);
      settingsStore.setTimezone('Asia/Kolkata');

      // Create sample lists
      const list1Result = await listRepo.create({
        userId,
        name: 'Work',
        sortOrder: 0,
      });

      const list2Result = await listRepo.create({
        userId,
        name: 'Personal',
        sortOrder: 1,
      });

      if (list1Result.success && list2Result.success) {
        // Create sample tasks
        const task1Result = await taskRepo.create({
          userId,
          listId: list1Result.data.id,
          title: 'Complete project proposal',
          notes: 'Include budget and timeline sections',
          status: 'pending',
          priority: 2,
        });

        const task2Result = await taskRepo.create({
          userId,
          title: 'Buy groceries',
          status: 'pending',
          priority: 1,
        });

        await taskRepo.create({
          userId,
          listId: list2Result.data.id,
          title: 'Call dentist',
          status: 'done',
          priority: 0,
        });

        // Create sample reminders
        if (task1Result.success) {
          await reminderRepo.create(
            {
              taskId: task1Result.data.id,
              type: 'time',
              whenTs: now(),
              nextFireTs: now(),
            },
            'Asia/Kolkata'
          );
        }

        if (task2Result.success) {
          await reminderRepo.create(
            {
              taskId: task2Result.data.id,
              type: 'time',
              whenTs: now(),
              repeatRule: createRRule.daily(7),
              nextFireTs: now(),
            },
            'Asia/Kolkata'
          );

          // Location reminder for grocery shopping
          await reminderRepo.create(
            {
              taskId: task2Result.data.id,
              type: 'location',
              whenTs: now(),
              nextFireTs: now(),
              geoLat: 40.7128,
              geoLng: -74.0060,
              radiusM: 200,
            },
            'Asia/Kolkata'
          );
        }
      }

      await loadStats();
      Alert.alert('Success', 'Sample data created successfully');
    } catch (error) {
      console.error('Failed to create sample data:', error);
      Alert.alert('Error', 'Failed to create sample data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestQueries = async () => {
    setIsLoading(true);
    try {
      const userId = settingsStore.getUserId();
      if (!userId) {
        Alert.alert('Info', 'No user ID found. Create sample data first.');
        return;
      }

      // Test various repository operations
      const results = [];

      // Test list operations
      const listsResult = await listRepo.findAll(userId);
      results.push(`Lists found: ${listsResult.success ? listsResult.data.length : 'Error'}`);

      // Test task operations
      const tasksResult = await taskRepo.findAll(userId);
      results.push(`Tasks found: ${tasksResult.success ? tasksResult.data.length : 'Error'}`);

      const pendingTasksResult = await taskRepo.findByStatus(userId, 'pending');
      results.push(`Pending tasks: ${pendingTasksResult.success ? pendingTasksResult.data.length : 'Error'}`);

      // Test reminder operations
      const remindersResult = await reminderRepo.count();
      results.push(`Reminders count: ${remindersResult.success ? remindersResult.data : 'Error'}`);

      const dueRemindersResult = await reminderRepo.findDue('Asia/Kolkata');
      results.push(`Due reminders: ${dueRemindersResult.success ? dueRemindersResult.data.length : 'Error'}`);

      Alert.alert(
        'Query Test Results',
        results.join('\n'),
        [{ text: 'OK' }]
      );
    } catch (error) {
      console.error('Failed to test queries:', error);
      Alert.alert('Error', 'Failed to test queries');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadStats();
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
        }
      >
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Database Statistics</Text>
          {stats ? (
            <View style={styles.statsGrid}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{stats.users}</Text>
                <Text style={styles.statLabel}>Users</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{stats.lists}</Text>
                <Text style={styles.statLabel}>Lists</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{stats.tasks}</Text>
                <Text style={styles.statLabel}>Tasks</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{stats.reminders}</Text>
                <Text style={styles.statLabel}>Reminders</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{stats.devices}</Text>
                <Text style={styles.statLabel}>Devices</Text>
              </View>
            </View>
          ) : (
            <Text style={styles.emptyText}>Loading statistics...</Text>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Settings Store</Text>
          <View style={styles.settingsInfo}>
            <Text style={styles.settingItem}>
              User ID: {settingsStore.getUserId() || 'Not set'}
            </Text>
            <Text style={styles.settingItem}>
              Timezone: {settingsStore.getTimezone()}
            </Text>
            <Text style={styles.settingItem}>
              Default Snooze: {settingsStore.getDefaultSnoozeMinutes()} min
            </Text>
            <Text style={styles.settingItem}>
              First Run: {settingsStore.isFirstRun() ? 'Yes' : 'No'}
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Development Actions</Text>
          <TouchableOpacity
            style={[styles.actionButton, styles.primaryButton]}
            onPress={handleCreateSampleData}
            disabled={isLoading}
          >
            <Text style={styles.primaryButtonText}>Create Sample Data</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.secondaryButton]}
            onPress={handleTestQueries}
            disabled={isLoading}
          >
            <Text style={styles.secondaryButtonText}>Test Queries</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.secondaryButton]}
            onPress={() => navigation.navigate('NotificationPreview')}
            disabled={isLoading}
          >
            <Text style={styles.secondaryButtonText}>🔔 Notification Test Center</Text>
          </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, styles.secondaryButton]}
              onPress={() => navigation.navigate('ContextFeatureTest')}
              disabled={isLoading}
            >
              <Text style={styles.secondaryButtonText}>🧪 Context Feature Tests</Text>
            </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.secondaryButton]}
            onPress={async () => {
              try {
                // Create a test task with reminder to show task detail screen
                const serviceManager = ServiceManager.getInstance();
                const taskCreationService = serviceManager.getTaskCreationService();
                
                const result = await taskCreationService.createFromNaturalLanguage(
                  'Test task with snooze in 5 minutes',
                  {
                    timezone: 'America/New_York',
                    userId: settingsStore.getUserId() || 'test-user',
                  }
                );
                
                if (result.success && result.task) {
                  navigation.navigate('TaskDetail', { taskId: result.task.id });
                } else {
                  Alert.alert('Error', 'Failed to create test task: ' + result.error);
                }
              } catch (error) {
                Alert.alert('Error', 'Failed to create test task');
                console.error('Test task creation error:', error);
              }
            }}
            disabled={isLoading}
          >
            <Text style={styles.secondaryButtonText}>📋 Test Task Detail + Snooze</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.dangerButton]}
            onPress={handleResetDatabase}
            disabled={isLoading}
          >
            <Text style={styles.dangerButtonText}>Reset Database</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Information</Text>
          <Text style={styles.infoText}>
            This screen is for development purposes only. It shows database
            statistics and provides tools for testing the offline-first domain
            implementation.
          </Text>
          <Text style={styles.infoText}>
            • Sample data includes lists, tasks, and reminders with timezone
            handling
          </Text>
          <Text style={styles.infoText}>
            • Test queries verify repository operations work correctly
          </Text>
          <Text style={styles.infoText}>
            • Reset database clears all local data and settings
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  actionButton: {
    alignItems: 'center',
    borderRadius: 8,
    marginBottom: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  container: {
    backgroundColor: '#f8fafc',
    flex: 1,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  dangerButton: {
    backgroundColor: '#dc2626',
  },
  dangerButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  emptyText: {
    color: '#9ca3af',
    fontSize: 16,
    padding: 20,
    textAlign: 'center',
  },
  infoText: {
    color: '#6b7280',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
  primaryButton: {
    backgroundColor: '#3b82f6',
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: '#e5e7eb',
  },
  secondaryButtonText: {
    color: '#374151',
    fontSize: 16,
    fontWeight: '500',
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    elevation: 3,
    marginBottom: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  sectionTitle: {
    color: '#1f2937',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  settingItem: {
    color: '#374151',
    fontFamily: 'monospace',
    fontSize: 14,
  },
  settingsInfo: {
    gap: 8,
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
    minWidth: 60,
  },
  statLabel: {
    color: '#6b7280',
    fontSize: 12,
    marginTop: 4,
  },
  statValue: {
    color: '#3b82f6',
    fontSize: 24,
    fontWeight: 'bold',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
});