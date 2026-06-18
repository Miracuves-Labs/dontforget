/**
 * ContextFeatureTestScreen - Comprehensive testing for location, voice, and calendar features
 * 
 * Features:
 * - Location service testing (geofences, permissions, distance calculations)
 * - Calendar integration testing (conflict detection, OAuth flows)
 * - Voice service testing (speech recognition, permissions)
 * - Integration testing for complete workflows
 * - Performance validation for all services
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import type { StackScreenProps } from '@react-navigation/stack';
import type { RootStackParamList } from '../navigation/types';
import { locationService } from '../services/LocationService';
import { calendarService } from '../services/CalendarService';
import { voiceService } from '../services/VoiceService';
import { calendarConflictService } from '../services/CalendarConflictService';
import { contextPermissionManager } from '../services/ContextPermissionManager';
import type { ContextPermissions } from '../services/ContextPermissionManager';
import { runContextServiceTests } from '../services/__tests__/ContextServicesIntegration.test';
import dayjs from 'dayjs';

type Props = StackScreenProps<RootStackParamList, 'ContextFeatureTest'>;

interface TestResult {
  name: string;
  status: 'pending' | 'running' | 'passed' | 'failed';
  message: string;
  duration: number | undefined;
}

export function ContextFeatureTestScreen({ navigation: _navigation }: Props) {
  const [permissions, setPermissions] = useState<ContextPermissions | null>(null);
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [overallProgress, setOverallProgress] = useState(0);

  useEffect(() => {
    void checkPermissions();
  }, []);

  const checkPermissions = async () => {
    try {
      const result = await contextPermissionManager.checkAllPermissions();
      if (result.success) {
        setPermissions(result.data);
      }
    } catch (err) {
      console.error('Failed to check permissions:', err);
    }
  };

  const updateTestResult = (name: string, updates: Partial<TestResult>) => {
    setTestResults(prev => {
      const index = prev.findIndex(test => test.name === name);
      if (index >= 0) {
        const updated = [...prev];
          const existing = updated[index];
          updated[index] = {
            name: existing.name,
            status: updates.status ?? existing.status,
            message: updates.message ?? existing.message,
            duration: updates.duration !== undefined ? updates.duration : existing.duration,
          };
        return updated;
      } else {
          return [...prev, { 
            name, 
            status: updates.status ?? 'pending', 
            message: updates.message ?? '',
            duration: updates.duration ?? undefined,
          }];
      }
    });
  };

  const runLocationTests = async () => {
    console.log('🧪 Running location service tests...');

    // Test 1: Permission check
    updateTestResult('Location Permissions', { status: 'running', message: 'Checking permissions...' });
    try {
      const startTime = Date.now();
      const permissions = await locationService.checkPermissions();
      const duration = Date.now() - startTime;
      
      updateTestResult('Location Permissions', {
        status: 'passed',
        message: `Location: ${permissions.location}, Background: ${permissions.backgroundLocation}, Can use: ${permissions.canUseGeofencing}`,
        duration,
      });
    } catch (err) {
      updateTestResult('Location Permissions', {
        status: 'failed',
        message: `Error: ${err}`,
      });
    }

    // Test 2: Distance calculation
    updateTestResult('Distance Calculation', { status: 'running', message: 'Testing distance calculation...' });
    try {
      const startTime = Date.now();
      // Test distance between SF and NYC
      const distance = locationService.calculateDistance(37.7749, -122.4194, 40.7128, -74.0060);
      const duration = Date.now() - startTime;
      
      const expectedDistance = 4129000; // Approximately 4129 km
      const isAccurate = Math.abs(distance - expectedDistance) < 50000; // 50km tolerance
      
      updateTestResult('Distance Calculation', {
        status: isAccurate ? 'passed' : 'failed',
        message: `SF to NYC: ${Math.round(distance / 1000)}km (expected ~4129km)`,
        duration,
      });
    } catch (err) {
      updateTestResult('Distance Calculation', {
        status: 'failed',
        message: `Error: ${err}`,
      });
    }

    // Test 3: Current location (if permissions available)
    if (permissions?.location.canUseGeofencing) {
      updateTestResult('Current Location', { status: 'running', message: 'Getting current location...' });
      try {
        const startTime = Date.now();
        const locationResult = await locationService.getCurrentLocation();
        const duration = Date.now() - startTime;
        
        if (locationResult.success) {
          updateTestResult('Current Location', {
            status: 'passed',
            message: `Lat: ${locationResult.data.latitude.toFixed(4)}, Lng: ${locationResult.data.longitude.toFixed(4)}`,
            duration,
          });
        } else {
          updateTestResult('Current Location', {
            status: 'failed',
            message: locationResult.error.message,
            duration,
          });
        }
      } catch (err) {
        updateTestResult('Current Location', {
          status: 'failed',
          message: `Error: ${err}`,
        });
      }
    }

    // Test 4: Geofence management
    updateTestResult('Geofence Management', { status: 'running', message: 'Testing geofence operations...' });
    try {
      const startTime = Date.now();
      const regions = locationService.getMonitoredRegions();
      const duration = Date.now() - startTime;
      
      updateTestResult('Geofence Management', {
        status: 'passed',
        message: `${regions.length}/20 regions monitored`,
        duration,
      });
    } catch (err) {
      updateTestResult('Geofence Management', {
        status: 'failed',
        message: `Error: ${err}`,
      });
    }
  };

  const runCalendarTests = async () => {
    console.log('🧪 Running calendar service tests...');

    // Test 1: Provider status
    updateTestResult('Calendar Providers', { status: 'running', message: 'Checking providers...' });
    try {
      const startTime = Date.now();
      const providers = await calendarService.getProviders();
      const duration = Date.now() - startTime;
      
      const connectedProviders = providers.filter(p => p.isConnected);
      updateTestResult('Calendar Providers', {
        status: 'passed',
        message: `${connectedProviders.length} connected (${connectedProviders.map(p => p.name).join(', ')})`,
        duration,
      });
    } catch (err) {
      updateTestResult('Calendar Providers', {
        status: 'failed',
        message: `Error: ${err}`,
      });
    }

    // Test 2: Busy time slots (if calendar connected)
    const hasCalendarConnection = permissions?.calendar.google || permissions?.calendar.microsoft;
    if (hasCalendarConnection) {
      updateTestResult('Busy Time Slots', { status: 'running', message: 'Fetching busy slots...' });
      try {
        const startTime = Date.now();
        const busySlots = await calendarService.getBusyTimeSlots();
        const duration = Date.now() - startTime;
        
        if (busySlots.success) {
          updateTestResult('Busy Time Slots', {
            status: 'passed',
            message: `Found ${busySlots.data.length} busy slots in next 48h`,
            duration,
          });
        } else {
          updateTestResult('Busy Time Slots', {
            status: 'failed',
            message: busySlots.error.message,
            duration,
          });
        }
      } catch (err) {
        updateTestResult('Busy Time Slots', {
          status: 'failed',
          message: `Error: ${err}`,
        });
      }

      // Test 3: Conflict detection
      updateTestResult('Conflict Detection', { status: 'running', message: 'Testing conflict detection...' });
      try {
        const startTime = Date.now();
        // Test with current time + 1 hour
        const testTime = dayjs().add(1, 'hour').toISOString();
        const conflictResult = await calendarService.isTimeConflicting(testTime as any, 30);
        const duration = Date.now() - startTime;
        
        if (conflictResult.success) {
          updateTestResult('Conflict Detection', {
            status: 'passed',
            message: conflictResult.data.hasConflict 
              ? `Conflict detected with ${conflictResult.data.conflictingEvents.length} events`
              : 'No conflicts detected',
            duration,
          });
        } else {
          updateTestResult('Conflict Detection', {
            status: 'failed',
            message: conflictResult.error.message,
            duration,
          });
        }
      } catch (err) {
        updateTestResult('Conflict Detection', {
          status: 'failed',
          message: `Error: ${err}`,
        });
      }
    }

    // Test 4: Smart scheduling
    updateTestResult('Smart Scheduling', { status: 'running', message: 'Testing smart scheduling...' });
    try {
      const startTime = Date.now();
      const testTime = dayjs().add(2, 'hours').toISOString();
      const smartResult = await calendarConflictService.checkAndSuggestTime(
        testTime as any,
        15,
        { avoidConflicts: true, respectQuietHours: true, timezone: 'America/New_York' }
      );
      const duration = Date.now() - startTime;
      
      if (smartResult.success) {
        const message = smartResult.data.hasConflict
          ? 'Found alternative time for conflict'
          : 'No conflicts to resolve';
        
        updateTestResult('Smart Scheduling', {
          status: 'passed',
          message,
          duration,
        });
      } else {
        updateTestResult('Smart Scheduling', {
          status: 'failed',
          message: smartResult.error.message,
          duration,
        });
      }
    } catch (err) {
      updateTestResult('Smart Scheduling', {
        status: 'failed',
        message: `Error: ${err}`,
      });
    }
  };

  const runVoiceTests = async () => {
    console.log('🧪 Running voice service tests...');

    // Test 1: Voice service initialization
    updateTestResult('Voice Initialization', { status: 'running', message: 'Initializing voice service...' });
    try {
      const startTime = Date.now();
      const initResult = await voiceService.initialize();
      const duration = Date.now() - startTime;
      
      updateTestResult('Voice Initialization', {
        status: initResult.success ? 'passed' : 'failed',
        message: initResult.success ? 'Voice service initialized' : initResult.error.message,
        duration,
      });
    } catch (err) {
      updateTestResult('Voice Initialization', {
        status: 'failed',
        message: `Error: ${err}`,
      });
    }

    // Test 2: Voice permissions
    updateTestResult('Voice Permissions', { status: 'running', message: 'Checking voice permissions...' });
    try {
      const startTime = Date.now();
      const permissions = await voiceService.checkPermissions();
      const duration = Date.now() - startTime;
      
      updateTestResult('Voice Permissions', {
        status: 'passed',
        message: `Microphone: ${permissions.microphone}, Speech: ${permissions.speechRecognition}, Can use: ${permissions.canUseVoice}`,
        duration,
      });
    } catch (err) {
      updateTestResult('Voice Permissions', {
        status: 'failed',
        message: `Error: ${err}`,
      });
    }

    // Test 3: Voice state management
    updateTestResult('Voice State Management', { status: 'running', message: 'Testing voice state...' });
    try {
      const startTime = Date.now();
      const initialState = voiceService.getState();
      const transcript = voiceService.getCurrentTranscript();
      const duration = Date.now() - startTime;
      
      updateTestResult('Voice State Management', {
        status: 'passed',
        message: `State: ${initialState}, Transcript length: ${transcript.length}`,
        duration,
      });
    } catch (err) {
      updateTestResult('Voice State Management', {
        status: 'failed',
        message: `Error: ${err}`,
      });
    }
  };

  const runIntegrationTests = async () => {
    console.log('🧪 Running integration tests...');

      // Test 0: Run comprehensive unit tests
      updateTestResult('Unit Test Suite', { status: 'running', message: 'Running comprehensive unit tests...' });
      try {
        const startTime = Date.now();
        const unitTestResults = await runContextServiceTests();
        const duration = Date.now() - startTime;
      
        const successRate = Math.round((unitTestResults.passedTests / unitTestResults.totalTests) * 100);
        const status = unitTestResults.failedTests === 0 ? 'passed' : 'failed';
      
        updateTestResult('Unit Test Suite', {
          status,
          message: `${unitTestResults.passedTests}/${unitTestResults.totalTests} tests passed (${successRate}%)`,
          duration,
        });
      } catch (err) {
        updateTestResult('Unit Test Suite', {
          status: 'failed',
          message: `Error: ${err}`,
        });
      }

    // Test 1: Permission manager integration
    updateTestResult('Permission Integration', { status: 'running', message: 'Testing permission manager...' });
    try {
      const startTime = Date.now();
      const features = await contextPermissionManager.getEnabledFeatures();
      const duration = Date.now() - startTime;
      
      if (features.success) {
        const enabledCount = features.data.filter(f => f.isEnabled).length;
        updateTestResult('Permission Integration', {
          status: 'passed',
          message: `${enabledCount}/${features.data.length} features enabled`,
          duration,
        });
      } else {
        updateTestResult('Permission Integration', {
          status: 'failed',
          message: features.error.message,
          duration,
        });
      }
    } catch (err) {
      updateTestResult('Permission Integration', {
        status: 'failed',
        message: `Error: ${err}`,
      });
    }

    // Test 2: Calendar integration availability
    updateTestResult('Calendar Integration', { status: 'running', message: 'Checking calendar integration...' });
    try {
      const startTime = Date.now();
      const isAvailable = await calendarConflictService.isCalendarIntegrationAvailable();
      const duration = Date.now() - startTime;
      
      updateTestResult('Calendar Integration', {
        status: 'passed',
        message: isAvailable ? 'Calendar integration available' : 'No calendar connected',
        duration,
      });
    } catch (err) {
      updateTestResult('Calendar Integration', {
        status: 'failed',
        message: `Error: ${err}`,
      });
    }

    // Test 3: Performance validation
    updateTestResult('Performance Validation', { status: 'running', message: 'Testing performance...' });
    try {
      const startTime = Date.now();
      
      // Run multiple operations and measure total time
      await Promise.all([
        contextPermissionManager.checkAllPermissions(),
        locationService.checkPermissions(),
        voiceService.checkPermissions(),
      ]);
      
      const duration = Date.now() - startTime;
      const isPerformant = duration < 1000; // Target: < 1 second
      
      updateTestResult('Performance Validation', {
        status: isPerformant ? 'passed' : 'failed',
        message: `All permission checks: ${duration}ms (target: <1000ms)`,
        duration,
      });
    } catch (err) {
      updateTestResult('Performance Validation', {
        status: 'failed',
        message: `Error: ${err}`,
      });
    }
  };

  const runAllTests = async () => {
    setIsRunningTests(true);
    setTestResults([]);
    setOverallProgress(0);

    try {
      await runLocationTests();
      setOverallProgress(25);
      
      await runCalendarTests();
      setOverallProgress(50);
      
      await runVoiceTests();
      setOverallProgress(75);
      
      await runIntegrationTests();
      setOverallProgress(100);
    } catch (err) {
      console.error('Test suite error:', err);
      Alert.alert('Test Error', 'An unexpected error occurred during testing');
    } finally {
      setIsRunningTests(false);
    }
  };

  const getTestStatusIcon = (status: TestResult['status']) => {
    switch (status) {
      case 'passed': return '✅';
      case 'failed': return '❌';
      case 'running': return '⏳';
      default: return '⏸️';
    }
  };

  const getTestStatusColor = (status: TestResult['status']) => {
    switch (status) {
      case 'passed': return '#10b981';
      case 'failed': return '#ef4444';
      case 'running': return '#f59e0b';
      default: return '#6b7280';
    }
  };

  const getSummaryInfo = () => {
    const total = testResults.length;
    const passed = testResults.filter(t => t.status === 'passed').length;
    const failed = testResults.filter(t => t.status === 'failed').length;
    const running = testResults.filter(t => t.status === 'running').length;
    
    return { total, passed, failed, running };
  };

  const summary = getSummaryInfo();

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>🧪 Context Features Test</Text>
        <Text style={styles.subtitle}>
          Comprehensive testing for location, voice, and calendar features
        </Text>
      </View>

      {/* Permission Status */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Current Permissions</Text>
        {permissions ? (
          <>
            <Text style={styles.permissionText}>
              📍 Location: {permissions.location.canUseGeofencing ? '✅ Enabled' : '❌ Disabled'}
            </Text>
            <Text style={styles.permissionText}>
              🎤 Voice: {permissions.voice.canUseVoice ? '✅ Enabled' : '❌ Disabled'}
            </Text>
            <Text style={styles.permissionText}>
              📅 Calendar: {permissions.calendar.google || permissions.calendar.microsoft ? '✅ Connected' : '❌ Not Connected'}
            </Text>
          </>
        ) : (
          <ActivityIndicator size="small" color="#007AFF" />
        )}
      </View>

      {/* Test Controls */}
      <View style={styles.section}>
        <TouchableOpacity
          style={[styles.primaryButton, isRunningTests && styles.disabledButton]}
          onPress={runAllTests}
          disabled={isRunningTests}
        >
          {isRunningTests ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.primaryButtonText}>Run All Tests</Text>
          )}
        </TouchableOpacity>
        
        {isRunningTests && (
          <View style={styles.progressContainer}>
            <Text style={styles.progressText}>Progress: {overallProgress}%</Text>
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${overallProgress}%` }]} />
            </View>
          </View>
        )}
      </View>

      {/* Test Summary */}
      {testResults.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Test Summary</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryText}>Total: {summary.total}</Text>
            <Text style={[styles.summaryText, { color: '#10b981' }]}>Passed: {summary.passed}</Text>
            <Text style={[styles.summaryText, { color: '#ef4444' }]}>Failed: {summary.failed}</Text>
            {summary.running > 0 && (
              <Text style={[styles.summaryText, { color: '#f59e0b' }]}>Running: {summary.running}</Text>
            )}
          </View>
        </View>
      )}

      {/* Test Results */}
      {testResults.map((test, index) => (
        <View key={index} style={styles.testItem}>
          <View style={styles.testHeader}>
            <Text style={styles.testIcon}>{getTestStatusIcon(test.status)}</Text>
            <Text style={styles.testName}>{test.name}</Text>
            {test.duration && (
              <Text style={styles.testDuration}>{test.duration}ms</Text>
            )}
          </View>
          <Text style={[styles.testMessage, { color: getTestStatusColor(test.status) }]}>
            {test.message}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#f8f9fa',
    flex: 1,
  },
  disabledButton: {
    opacity: 0.6,
  },
  header: {
    backgroundColor: 'white',
    borderBottomColor: '#e1e8ed',
    borderBottomWidth: 1,
    padding: 20,
  },
  permissionText: {
    color: '#1a1a1a',
    fontSize: 14,
    marginBottom: 8,
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: '#007AFF',
    borderRadius: 8,
    padding: 16,
  },
  primaryButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  progressBar: {
    backgroundColor: '#e1e8ed',
    borderRadius: 4,
    height: 8,
    overflow: 'hidden',
  },
  progressContainer: {
    marginTop: 16,
  },
  progressFill: {
    backgroundColor: '#007AFF',
    height: '100%',
  },
  progressText: {
    color: '#657786',
    fontSize: 14,
    marginBottom: 8,
  },
  section: {
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderColor: '#e1e8ed',
    borderTopWidth: 1,
    marginTop: 12,
    padding: 20,
  },
  sectionTitle: {
    color: '#1a1a1a',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  subtitle: {
    color: '#657786',
    fontSize: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  summaryText: {
    fontSize: 14,
    fontWeight: '600',
  },
  testDuration: {
    color: '#657786',
    fontSize: 12,
  },
  testHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    marginBottom: 8,
  },
  testIcon: {
    fontSize: 16,
    marginRight: 12,
  },
  testItem: {
    backgroundColor: 'white',
    borderBottomColor: '#e1e8ed',
    borderBottomWidth: 1,
    marginTop: 1,
    padding: 16,
  },
  testMessage: {
    fontSize: 14,
    marginLeft: 28,
  },
  testName: {
    color: '#1a1a1a',
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
  },
  title: {
    color: '#1a1a1a',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
});