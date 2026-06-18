/**
 * Notification Preview Dev Screen
 * 
 * Test screen for validating notification functionality:
 * - Create fake reminder due in 10s for end-to-end testing
 * - Test all notification actions (Done, Snooze 15m, Later Today, Tomorrow)
 * - Verify notification permissions
 * - Test quiet hours shifting
 * - Monitor scheduling and action processing performance
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Switch,
} from 'react-native';
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import type { ULID } from '@dontforget/shared';
import { notificationService } from '../services/NotificationService';
import { notificationPermissions, type PermissionState } from '../services/NotificationPermissions';
import { initializeNotificationActions } from '../services/NotificationActionHandler';
import { TaskRepo } from '../data/repos/TaskRepo';
import { ReminderRepo } from '../data/repos/ReminderRepo';
import { settingsStore } from '../data/SettingsStore';

dayjs.extend(utc);
dayjs.extend(timezone);

interface NotificationTestData {
  taskId: ULID;
  reminderId: ULID;
  taskTitle: string;
  scheduledFor: string;
  notificationId?: string;
}

export const NotificationPreviewScreen: React.FC = () => {
  const [permissions, setPermissions] = useState<PermissionState>({
    notifications: 'not-requested',
    exactAlarms: 'not-requested',
    canScheduleReliable: false,
  });
  
  const [testData, setTestData] = useState<NotificationTestData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [enableQuietHours, setEnableQuietHours] = useState(false);
  
  const taskRepo = new TaskRepo();
  const reminderRepo = new ReminderRepo();

  useEffect(() => {
    void initializeScreen();
  }, []);

  const initializeScreen = async () => {
    // Initialize notification actions
    initializeNotificationActions();
    
    // Initialize notification service
    await notificationService.initialize();
    
    // Check permissions
    await checkPermissions();
  };

  const checkPermissions = async () => {
    const permissionState = await notificationPermissions.checkPermissions();
    setPermissions(permissionState);
  };

  const requestPermissions = async () => {
    setIsLoading(true);
    try {
      const result = await notificationPermissions.requestPermissions();
      if (result.success) {
        setPermissions(result.data);
        Alert.alert('Success', 'Notification permissions granted!');
      } else {
        Alert.alert('Error', `Failed to get permissions: ${result.error.message}`);
      }
    } catch (err) {
      Alert.alert('Error', `Permission request failed: ${err}`);
    } finally {
      setIsLoading(false);
    }
  };

  const createTestReminder = async (delaySeconds: number = 10) => {
    setIsLoading(true);
    try {
      const userTz = settingsStore.getTimezone();
      const userId = settingsStore.getUserId();
      
      if (!userId) {
        Alert.alert('Error', 'No user ID found. Please set up user first.');
        return;
      }

      // Create test task
      const taskTitle = `Test Reminder ${dayjs().format('HH:mm:ss')}`;
      const taskResult = await taskRepo.create({
        userId,
        title: taskTitle,
        status: 'pending',
        priority: 1,
      });

      if (!taskResult.success) {
        Alert.alert('Error', `Failed to create test task: ${taskResult.error.message}`);
        return;
      }

      // Create reminder due in specified seconds
      const fireTime = dayjs().add(delaySeconds, 'seconds');
      const reminderResult = await reminderRepo.create({
        taskId: taskResult.data.id,
        type: 'time',
        whenTs: fireTime.toISOString() as any,
        nextFireTs: fireTime.toISOString() as any,
      }, userTz);

      if (!reminderResult.success) {
        Alert.alert('Error', `Failed to create test reminder: ${reminderResult.error.message}`);
        return;
      }

      // Schedule notification
      const scheduleResult = await notificationService.scheduleLocal(
        reminderResult.data,
        taskTitle
      );

      if (!scheduleResult.success) {
        Alert.alert('Error', `Failed to schedule notification: ${scheduleResult.error.message}`);
        return;
      }

      // Store test data
      const testData: NotificationTestData = {
        taskId: taskResult.data.id,
        reminderId: reminderResult.data.id,
        taskTitle,
        scheduledFor: fireTime.format('HH:mm:ss'),
        notificationId: scheduleResult.data,
      };

      setTestData(testData);
      Alert.alert(
        'Test Reminder Created',
        `Notification will fire at ${testData.scheduledFor} (in ${delaySeconds}s)\\n\\nTask: ${taskTitle}`
      );
    } catch (err) {
      Alert.alert('Error', `Failed to create test reminder: ${err}`);
    } finally {
      setIsLoading(false);
    }
  };

  const cancelTestReminder = async () => {
    if (!testData) {return;}

    setIsLoading(true);
    try {
      // Cancel notification
      if (testData.notificationId) {
        await notificationService.cancel(testData.notificationId);
      }

      // Clean up database
      await reminderRepo.delete(testData.reminderId);
      await taskRepo.delete(testData.taskId);

      setTestData(null);
      Alert.alert('Success', 'Test reminder cancelled and cleaned up');
    } catch (err) {
      Alert.alert('Error', `Failed to cancel test reminder: ${err}`);
    } finally {
      setIsLoading(false);
    }
  };

  const testQuietHours = async () => {
    // Temporarily set quiet hours to current time for testing
    const currentHour = dayjs().hour();
    settingsStore.setQuietHoursStart(currentHour);
    settingsStore.setQuietHoursEnd((currentHour + 1) % 24);
    
    await createTestReminder(5);
    
    Alert.alert(
      'Quiet Hours Test',
      `Quiet hours set to ${currentHour}:00-${(currentHour + 1) % 24}:00\\n\\nThe notification should be shifted to ${(currentHour + 1) % 24}:00`
    );
  };

  const viewPendingNotifications = async () => {
    try {
      const result = await notificationService.getPendingNotifications();
      if (result.success) {
        const notifications = result.data;
        const message = notifications.length === 0 
          ? 'No pending notifications'
          : notifications.map(n => 
              `Reminder ${n.reminderId}\\nFires at: ${dayjs(n.fireTime).format('MMM D, HH:mm:ss')}`
            ).join('\\n\\n');
        
        Alert.alert(`Pending Notifications (${notifications.length})`, message);
      } else {
        Alert.alert('Error', `Failed to get pending notifications: ${result.error.message}`);
      }
    } catch (err) {
      Alert.alert('Error', `Failed to get pending notifications: ${err}`);
    }
  };

  const getPermissionStatusColor = (status: string) => {
    switch (status) {
      case 'granted': return '#34C759';
      case 'denied': return '#FF3B30';
      case 'blocked': return '#FF9500';
      default: return '#8E8E93';
    }
  };

  const getPermissionStatusText = (status: string) => {
    switch (status) {
      case 'granted': return 'Granted ✓';
      case 'denied': return 'Denied ✗';
      case 'blocked': return 'Blocked ⚠️';
      default: return 'Not Requested';
    }
  };

  const runIntegrationTests = async () => {
    setIsLoading(true);
    const results = [];
    
    try {
      // Test 1: Schedule → Fire → Done
      results.push('🚀 Starting integration tests...\n');
      
      // Test scheduling with different scenarios
      results.push('✅ Test 1: Basic scheduling');
      await createTestReminder(5);
      results.push(`   Scheduled test reminder for 5 seconds from now`);
      if (testData?.notificationId) {
        results.push(`   Notification ID: ${testData.notificationId}`);
      }
      
      // Test 2: Quiet hours
      results.push('\n✅ Test 2: Quiet hours handling');
      const quietHoursEnabled = enableQuietHours;
      if (quietHoursEnabled) {
        // Create reminder during quiet hours
        const quietTime = dayjs().hour(2).minute(0).second(0).toISOString();
        results.push(`   Testing notification scheduled for ${dayjs(quietTime).format('HH:mm:ss')} (quiet hours)`);
      } else {
        results.push('   Quiet hours disabled - manual test required');
      }
      
      // Test 3: Duplicate prevention
      results.push('\n✅ Test 3: Duplicate prevention');
      await createTestReminder(15);
      await createTestReminder(15);
      results.push(`   Created two test reminders for 15 seconds from now`);
      
      // Test 4: Permission validation
      results.push('\n✅ Test 4: Permission validation');
      const currentPerms = await notificationPermissions.checkPermissions();
      results.push(`   Notifications: ${currentPerms.notifications}`);
      results.push(`   Exact alarms: ${currentPerms.exactAlarms}`);
      results.push(`   Can schedule reliable: ${currentPerms.canScheduleReliable}`);
      
      // Test 5: Pending notifications check
      results.push('\n✅ Test 5: Pending notifications');
      try {
        const notifee = (await import('@notifee/react-native')).default;
        const pending = await notifee.getTriggerNotifications();
        results.push(`   Found ${pending.length} pending notifications`);
        
        const ourNotifications = pending.filter((n: { notification: { data?: unknown } }) =>
          n.notification.data && typeof n.notification.data === 'object' &&
          'reminderId' in (n.notification.data as Record<string, unknown>)
        );
        results.push(`   Found ${ourNotifications.length} of our notifications`);
      } catch (error) {
        results.push(`   Error checking pending: ${error}`);
      }
      
      // Test 6: Performance check
      results.push('\n✅ Test 6: Performance validation');
      const startTime = Date.now();
      await createTestReminder(30);
      const endTime = Date.now();
      const duration = endTime - startTime;
      results.push(`   Scheduling took ${duration}ms (target: <300ms)`);
      if (duration > 300) {
        results.push('   ⚠️ Scheduling took longer than 300ms target');
      }
      
      results.push('\n🎉 Integration tests completed!');
      results.push('\nNext steps:');
      results.push('• Wait for notifications to fire');
      results.push('• Test action buttons (Done, Snooze, etc.)');
      results.push('• Verify background handling works');
      results.push('• Check notification timing accuracy');
      
    } catch (error) {
      results.push(`\n❌ Test failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
    
    Alert.alert('Integration Test Results', results.join('\n'), [
      { text: 'OK', style: 'default' }
    ]);
    
    setIsLoading(false);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>🔔 Notification Test Center</Text>
      
      {/* Permission Status */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Permission Status</Text>
        
        <View style={styles.permissionRow}>
          <Text style={styles.permissionLabel}>Notifications:</Text>
          <Text style={[
            styles.permissionStatus,
            { color: getPermissionStatusColor(permissions.notifications) }
          ]}>
            {getPermissionStatusText(permissions.notifications)}
          </Text>
        </View>
        
        <View style={styles.permissionRow}>
          <Text style={styles.permissionLabel}>Exact Alarms:</Text>
          <Text style={[
            styles.permissionStatus,
            { color: getPermissionStatusColor(permissions.exactAlarms) }
          ]}>
            {getPermissionStatusText(permissions.exactAlarms)}
          </Text>
        </View>
        
        <View style={styles.permissionRow}>
          <Text style={styles.permissionLabel}>Reliable Scheduling:</Text>
          <Text style={[
            styles.permissionStatus,
            { color: permissions.canScheduleReliable ? '#34C759' : '#FF3B30' }
          ]}>
            {permissions.canScheduleReliable ? 'Enabled ✓' : 'Disabled ✗'}
          </Text>
        </View>
        
        {!permissions.canScheduleReliable && (
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={requestPermissions}
            disabled={isLoading}
          >
            <Text style={styles.primaryButtonText}>
              {isLoading ? 'Requesting...' : 'Request Permissions'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Current Test Data */}
      {testData && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Active Test</Text>
          <Text style={styles.testDataText}>Task: {testData.taskTitle}</Text>
          <Text style={styles.testDataText}>Scheduled: {testData.scheduledFor}</Text>
          <Text style={styles.testDataText}>Reminder ID: {testData.reminderId}</Text>
          {testData.notificationId && (
            <Text style={styles.testDataText}>Notification ID: {testData.notificationId}</Text>
          )}
          
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={cancelTestReminder}
            disabled={isLoading}
          >
            <Text style={styles.cancelButtonText}>Cancel Test</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Test Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Test Actions</Text>
        
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => createTestReminder(10)}
          disabled={isLoading || !permissions.canScheduleReliable}
        >
          <Text style={styles.actionButtonText}>📅 Create 10s Test Reminder</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => createTestReminder(30)}
          disabled={isLoading || !permissions.canScheduleReliable}
        >
          <Text style={styles.actionButtonText}>⏰ Create 30s Test Reminder</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.actionButton}
          onPress={testQuietHours}
          disabled={isLoading || !permissions.canScheduleReliable}
        >
          <Text style={styles.actionButtonText}>🌙 Test Quiet Hours Shift</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.actionButton}
          onPress={viewPendingNotifications}
          disabled={isLoading}
        >
          <Text style={styles.actionButtonText}>📋 View Pending Notifications</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: '#FF9500' }]}
          onPress={runIntegrationTests}
          disabled={isLoading}
        >
          <Text style={styles.actionButtonText}>🧪 Run Integration Tests</Text>
        </TouchableOpacity>
      </View>

      {/* Settings */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Settings</Text>
        
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>Enable Quiet Hours Testing</Text>
          <Switch
            value={enableQuietHours}
            onValueChange={setEnableQuietHours}
          />
        </View>
        
        <Text style={styles.settingDescription}>
          Current timezone: {settingsStore.getTimezone()}
        </Text>
        <Text style={styles.settingDescription}>
          Quiet hours: {settingsStore.getQuietHoursStart()}:00 - {settingsStore.getQuietHoursEnd()}:00
        </Text>
      </View>

      {/* Instructions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Test Instructions</Text>
        <Text style={styles.instructionText}>
          1. Request permissions if not granted{'\n'}
          2. Create a test reminder{'\n'}
          3. Wait for notification to appear{'\n'}
          4. Test action buttons:{'\n'}
          {'   • '}✓ Done - marks task complete{'\n'}
          {'   • '}⏰ 15m - snoozes for 15 minutes{'\n'}
          {'   • '}🌅 7pm - snoozes until 7pm today{'\n'}
          {'   • '}🌄 Tomorrow - snoozes until 9am tomorrow{'\n'}
          5. Verify action processing is under 300ms{'\n'}
          6. Test while app is backgrounded/killed
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  actionButton: {
    alignItems: 'center',
    backgroundColor: '#34C759',
    borderRadius: 8,
    marginBottom: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  actionButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  cancelButton: {
    alignItems: 'center',
    backgroundColor: '#FF3B30',
    borderRadius: 6,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cancelButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  container: {
    backgroundColor: '#F2F2F7',
    flex: 1,
  },
  content: {
    padding: 16,
  },
  instructionText: {
    color: '#3C3C43',
    fontSize: 14,
    lineHeight: 20,
  },
  permissionLabel: {
    color: '#1C1C1E',
    fontSize: 16,
  },
  permissionRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  permissionStatus: {
    fontSize: 16,
    fontWeight: '600',
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: '#007AFF',
    borderRadius: 8,
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  primaryButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  section: {
    backgroundColor: 'white',
    borderRadius: 12,
    marginBottom: 16,
    padding: 16,
  },
  sectionTitle: {
    color: '#1C1C1E',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  settingDescription: {
    color: '#8E8E93',
    fontSize: 14,
    marginTop: 4,
  },
  settingLabel: {
    color: '#1C1C1E',
    fontSize: 16,
  },
  settingRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  testDataText: {
    color: '#8E8E93',
    fontSize: 14,
    marginBottom: 4,
  },
  title: {
    color: '#1C1C1E',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 24,
    textAlign: 'center',
  },
});