import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SyncService } from '../services/SyncService';
import { useAuth } from '../contexts/AuthContext';
import type { RootStackScreenProps } from '../navigation/types';

type Props = RootStackScreenProps<'AddQuick'>;

export const SimpleAddTaskScreen: React.FC<Props> = ({ navigation }) => {
  const [taskText, setTaskText] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const { isAuthenticated } = useAuth();
  
  const syncService = SyncService.getInstance();

  const handleCreateTask = async () => {
    if (!taskText.trim()) {
      Alert.alert('Error', 'Please enter a task');
      return;
    }

    if (!isAuthenticated) {
      Alert.alert('Sign In Required', 'Please sign in to create and sync tasks');
      return;
    }

    try {
      setIsCreating(true);

      // Create a simple task object
      const newTask = {
        id: `task_${Date.now()}_${Math.random().toString(36).substring(2)}`,
        content: taskText.trim(),
        completed: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isDeleted: false,
      };

      // Push the new task to the backend
      const syncResult = await syncService.pushSync({
        tasks: [newTask],
        lists: [],
        reminders: [],
      });

      if (syncResult.success) {
        Alert.alert(
          'Success', 
          'Task created and synced successfully!',
          [
            {
              text: 'OK',
              onPress: () => {
                setTaskText('');
                navigation.goBack();
              }
            }
          ]
        );
      } else {
        Alert.alert('Sync Error', `Failed to sync task: ${syncResult.error}`);
      }
    } catch (error) {
      console.error('Task creation error:', error);
      Alert.alert('Error', 'Failed to create task');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Create New Task</Text>
        <Text style={styles.subtitle}>
          What would you like to be reminded about?
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Enter your task..."
          placeholderTextColor="#9ca3af"
          value={taskText}
          onChangeText={setTaskText}
          multiline
          textAlignVertical="top"
          maxLength={200}
        />

        <Text style={styles.charCount}>
          {taskText.length}/200 characters
        </Text>

        {!isAuthenticated && (
          <View style={styles.signInPrompt}>
            <Text style={styles.signInText}>
              Sign in to sync your tasks across devices
            </Text>
            <TouchableOpacity
              style={styles.signInButton}
              onPress={() => navigation.navigate('Login')}
            >
              <Text style={styles.signInButtonText}>Sign In</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.createButton,
              (!taskText.trim() || isCreating) && styles.createButtonDisabled
            ]}
            onPress={handleCreateTask}
            disabled={!taskText.trim() || isCreating}
          >
            {isCreating ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text style={styles.createButtonText}>
                {isAuthenticated ? 'Create & Sync' : 'Create Locally'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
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
    fontSize: 28,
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
  input: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#1f2937',
    minHeight: 120,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    marginBottom: 8,
  },
  charCount: {
    fontSize: 12,
    color: '#9ca3af',
    textAlign: 'right',
    marginBottom: 24,
  },
  signInPrompt: {
    backgroundColor: '#fef3c7',
    padding: 16,
    borderRadius: 8,
    marginBottom: 24,
    alignItems: 'center',
  },
  signInText: {
    fontSize: 14,
    color: '#92400e',
    textAlign: 'center',
    marginBottom: 12,
  },
  signInButton: {
    backgroundColor: '#3b82f6',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
  },
  signInButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '500',
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 'auto',
    paddingBottom: 20,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: '#e5e7eb',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
  createButton: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: '#3b82f6',
    alignItems: 'center',
  },
  createButtonDisabled: {
    backgroundColor: '#9ca3af',
  },
  createButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
});