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
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 'auto',
    paddingBottom: 20,
  },
  cancelButton: {
    alignItems: 'center',
    backgroundColor: '#e5e7eb',
    borderRadius: 12,
    flex: 1,
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  cancelButtonText: {
    color: '#374151',
    fontSize: 16,
    fontWeight: '600',
  },
  charCount: {
    color: '#9ca3af',
    fontSize: 12,
    marginBottom: 24,
    textAlign: 'right',
  },
  container: {
    backgroundColor: '#f8fafc',
    flex: 1,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  createButton: {
    alignItems: 'center',
    backgroundColor: '#3b82f6',
    borderRadius: 12,
    flex: 1,
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  createButtonDisabled: {
    backgroundColor: '#9ca3af',
  },
  createButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  input: {
    backgroundColor: '#ffffff',
    borderColor: '#e5e7eb',
    borderRadius: 12,
    borderWidth: 1,
    color: '#1f2937',
    fontSize: 16,
    marginBottom: 8,
    minHeight: 120,
    padding: 16,
  },
  signInButton: {
    backgroundColor: '#3b82f6',
    borderRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  signInButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '500',
  },
  signInPrompt: {
    alignItems: 'center',
    backgroundColor: '#fef3c7',
    borderRadius: 8,
    marginBottom: 24,
    padding: 16,
  },
  signInText: {
    color: '#92400e',
    fontSize: 14,
    marginBottom: 12,
    textAlign: 'center',
  },
  subtitle: {
    color: '#6b7280',
    fontSize: 16,
    lineHeight: 24,
    marginBottom: 24,
  },
  title: {
    color: '#1f2937',
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 8,
  },
});