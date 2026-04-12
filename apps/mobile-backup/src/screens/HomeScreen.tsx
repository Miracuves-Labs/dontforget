import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { SyncService } from '../services/SyncService';
import { useAuth } from '../contexts/AuthContext';

dayjs.extend(relativeTime);

interface TaskWithReminders {
  task: {
    id: string;
    title: string;
    status: string;
    createdAt: string;
  };
  reminders: Array<{
    type: string;
    nextFireTs: string;
    taskId: string;
  }>;
}

// HomeScreen component shows tasks and connects to backend

export const HomeScreen = ({navigation}: any) => {
  const [tasks, setTasks] = useState<TaskWithReminders[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');

  const { isAuthenticated, user, signOut } = useAuth();
  const syncService = SyncService.getInstance();

  useEffect(() => {
    loadTasks();
  }, []);

  const loadTasks = async () => {
    try {
      setLoading(true);
      setError('');

      if (!isAuthenticated) {
        // Show demo tasks for unauthenticated users
        setTasks([
          {
            task: {
              id: 'demo-1',
              title: 'Welcome to Don\'t Forget!',
              status: 'pending',
              createdAt: new Date().toISOString(),
            },
            reminders: []
          },
          {
            task: {
              id: 'demo-2', 
              title: 'Sign in to sync across devices',
              status: 'pending',
              createdAt: new Date(Date.now() - 3600000).toISOString(),
            },
            reminders: []
          }
        ]);
        return;
      }

      // Sync with backend to get latest tasks
      setSyncing(true);
      const syncResult = await syncService.pullSync();
      
      if (!syncResult.success) {
        setError(`Sync failed: ${syncResult.error}`);
        // Show cached/local tasks if available
        setTasks([]);
        return;
      }

      // For demo purposes, show the synced data structure
      const syncedTasks = syncResult.data?.tasks || [];
      const syncedReminders = syncResult.data?.reminders || [];
      
      // Combine tasks with their reminders
      const tasksWithReminders = syncedTasks.map((task: Record<string, any>) => ({
        task: {
          id: task.id as string,
          title: (task.content || task.title || 'Untitled Task') as string,
          status: (task.completed ? 'done' : 'pending') as string,
          createdAt: task.createdAt as string,
        },
        reminders: syncedReminders.filter((reminder: Record<string, any>) => reminder.taskId === task.id)
      }));

      setTasks(tasksWithReminders);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      
      // Show helpful message for demo
      if (errorMessage.includes('No auth token')) {
        setError('Please sign in to sync your tasks');
      }
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  };

  const getTaskStatusIcon = (status: string): string => {
    switch (status) {
      case 'done': return '✅';
      case 'snoozed': return '😴';
      default: return '⏰';
    }
  };

  const getNextReminderTime = (reminders: Array<{ type: string; nextFireTs: string }>): string | null => {
    const now = dayjs();
    const upcoming = reminders
      .filter(r => r.type === 'time' && dayjs(r.nextFireTs).isAfter(now))
      .sort((a, b) => dayjs(a.nextFireTs).diff(dayjs(b.nextFireTs)))[0];
    
    return upcoming ? dayjs(upcoming.nextFireTs).fromNow() : null;
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView 
        style={styles.scrollView} 
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={syncing}
            onRefresh={loadTasks}
            tintColor="#3b82f6"
            title="Pull to sync"
          />
        }
      >
        <Text style={styles.title}>Don't Forget</Text>
        <Text style={styles.subtitle}>
          Set a reminder in two taps; it fires with high reliability at the
          right time/place.
        </Text>

        <TouchableOpacity
          style={styles.quickButton}
          onPress={() => navigation.navigate('AddQuick')}>
          <Text style={styles.quickButtonText}>+ Quick Reminder</Text>
        </TouchableOpacity>

        <View style={styles.recentSection}>
          <Text style={styles.sectionTitle}>Recent Tasks</Text>
          
          {loading && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#3b82f6" />
              <Text style={styles.loadingText}>Loading tasks...</Text>
            </View>
          )}

          {error && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity style={styles.retryButton} onPress={loadTasks}>
                <Text style={styles.retryButtonText}>Retry</Text>
              </TouchableOpacity>
            </View>
          )}

          {!loading && !error && tasks.length === 0 && (
            <Text style={styles.emptyText}>No tasks yet</Text>
          )}

          {!loading && !error && tasks.length > 0 && (
            <View style={styles.tasksList}>
              {tasks.slice(0, 5).map(({ task, reminders }) => {
                const nextReminder = getNextReminderTime(reminders || []);
                return (
                  <TouchableOpacity
                    key={task.id}
                    style={styles.taskCard}
                    onPress={() => navigation.navigate('TaskDetail', { taskId: task.id })}
                  >
                    <View style={styles.taskHeader}>
                      <Text style={styles.taskIcon}>{getTaskStatusIcon(task.status)}</Text>
                      <Text style={styles.taskTitle} numberOfLines={1}>
                        {task.title}
                      </Text>
                    </View>
                    <View style={styles.taskMeta}>
                      <Text style={styles.taskCreated}>
                        Created {dayjs(task.createdAt).fromNow()}
                      </Text>
                      {nextReminder && (
                        <Text style={styles.taskReminder}>
                          Due {nextReminder}
                        </Text>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
              
              {tasks.length > 5 && (
                <TouchableOpacity style={styles.showMoreButton}>
                  <Text style={styles.showMoreText}>
                    Show {tasks.length - 5} more tasks
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>

        <View style={styles.bottomActions}>
          {isAuthenticated && (
            <View style={styles.userInfo}>
              <Text style={styles.userText}>
                Signed in as {user?.name || user?.email || 'User'}
              </Text>
              {syncing && (
                <View style={styles.syncIndicator}>
                  <ActivityIndicator size="small" color="#3b82f6" />
                  <Text style={styles.syncText}>Syncing...</Text>
                </View>
              )}
              <TouchableOpacity
                style={styles.signOutButton}
                onPress={signOut}>
                <Text style={styles.signOutButtonText}>Sign Out</Text>
              </TouchableOpacity>
            </View>
          )}
          
          {!isAuthenticated && (
            <TouchableOpacity
              style={styles.signInButton}
              onPress={() => navigation.navigate('Login')}>
              <Text style={styles.signInButtonText}>Sign In to Sync</Text>
            </TouchableOpacity>
          )}
          
          <TouchableOpacity
            style={styles.settingsButton}
            onPress={() => navigation.navigate('Settings')}>
            <Text style={styles.settingsButtonText}>Settings</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#6b7280',
    marginBottom: 32,
    lineHeight: 24,
  },
  quickButton: {
    backgroundColor: '#6366f1',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 32,
  },
  quickButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  recentSection: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 16,
    color: '#9ca3af',
    textAlign: 'center',
    marginTop: 40,
  },
  bottomActions: {
    padding: 20,
    paddingBottom: 34,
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
  scrollView: {
    flex: 1,
  },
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
  tasksList: {
    gap: 12,
  },
  taskCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  taskHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  taskIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  taskTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  taskMeta: {
    gap: 4,
  },
  taskCreated: {
    fontSize: 12,
    color: '#9ca3af',
  },
  taskReminder: {
    fontSize: 12,
    color: '#3b82f6',
    fontWeight: '500',
  },
  showMoreButton: {
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 8,
  },
  showMoreText: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '500',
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
});