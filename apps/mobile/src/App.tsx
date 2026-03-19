import React, { useState, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  StatusBar,
  Platform,
} from 'react-native';
import { CONFIG } from './config/development';

// Enhanced Home Screen with loading states and better UX
const HomeScreen = () => {
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<
    'idle' | 'connected' | 'failed'
  >('idle');
  const [serverInfo, setServerInfo] = useState<any>(null);

  const testBackendConnection = async () => {
    setIsConnecting(true);
    setConnectionStatus('idle');

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(
        () => controller.abort(),
        CONFIG.NETWORK.TIMEOUT,
      );

      const response = await fetch(CONFIG.API_BASE_URL + '/health', {
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
        },
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Server responded with status: ${response.status}`);
      }

      const data = await response.json();
      setServerInfo(data);
      setConnectionStatus('connected');

      Alert.alert(
        'Backend Connection Success! 🎉',
        `Status: ${data.status}\nUptime: ${Math.round(data.uptime)}s\nDatabase: ${data.database}\nVersion: ${data.version}`,
        [{ text: 'Great!', style: 'default' }],
      );
    } catch (error) {
      setConnectionStatus('failed');
      let errorMessage = 'Unknown error occurred';

      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          errorMessage = 'Connection timeout - server may be down';
        } else {
          errorMessage = error.message;
        }
      }

      Alert.alert('Backend Connection Failed ❌', errorMessage, [
        { text: 'Retry', onPress: testBackendConnection },
        { text: 'OK', style: 'cancel' },
      ]);
    } finally {
      setIsConnecting(false);
    }
  };

  // Auto-test connection on app start
  useEffect(() => {
    if (CONFIG.DEV_TOOLS.SHOW_NETWORK_INDICATOR) {
      testBackendConnection();
    }
  }, []);

  const getConnectionStatusIcon = () => {
    switch (connectionStatus) {
      case 'connected':
        return '✅';
      case 'failed':
        return '❌';
      default:
        return '🔄';
    }
  };

  const getConnectionStatusText = () => {
    switch (connectionStatus) {
      case 'connected':
        return `Backend: Connected (${serverInfo?.status})`;
      case 'failed':
        return 'Backend: Connection Failed';
      default:
        return 'Backend: Not tested';
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#f5f5f5" />

      <View style={styles.header}>
        <Text style={styles.title}>Don't Forget</Text>
        <Text style={styles.subtitle}>Development Testing Dashboard</Text>
        {CONFIG.DEBUG && (
          <View style={styles.debugBadge}>
            <Text style={styles.debugText}>DEBUG MODE</Text>
          </View>
        )}
      </View>

      <View style={styles.testSection}>
        <TouchableOpacity
          style={[styles.button, isConnecting && styles.buttonDisabled]}
          onPress={testBackendConnection}
          disabled={isConnecting}
        >
          {isConnecting ? (
            <View style={styles.buttonContent}>
              <ActivityIndicator
                size="small"
                color="#fff"
                style={styles.loader}
              />
              <Text style={styles.buttonText}>Connecting...</Text>
            </View>
          ) : (
            <Text style={styles.buttonText}>Test Backend Connection</Text>
          )}
        </TouchableOpacity>

        {connectionStatus === 'connected' && serverInfo && (
          <View style={styles.serverInfoCard}>
            <Text style={styles.serverInfoTitle}>Server Information</Text>
            <Text style={styles.serverInfoText}>
              Uptime: {Math.round(serverInfo.uptime)}s
            </Text>
            <Text style={styles.serverInfoText}>
              Database: {serverInfo.database}
            </Text>
            <Text style={styles.serverInfoText}>
              Version: {serverInfo.version}
            </Text>
            <Text style={styles.serverInfoText}>
              Environment: {CONFIG.ENVIRONMENT}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.statusContainer}>
        <Text style={styles.sectionTitle}>System Status</Text>
        <View style={styles.statusGrid}>
          <View style={styles.statusItem}>
            <Text style={styles.statusIcon}>✅</Text>
            <Text style={styles.statusText}>React Navigation</Text>
          </View>
          <View style={styles.statusItem}>
            <Text style={styles.statusIcon}>✅</Text>
            <Text style={styles.statusText}>Safe Area Context</Text>
          </View>
          <View style={styles.statusItem}>
            <Text style={styles.statusIcon}>{getConnectionStatusIcon()}</Text>
            <Text style={styles.statusText}>{getConnectionStatusText()}</Text>
          </View>
          <View style={styles.statusItem}>
            <Text style={styles.statusIcon}>�</Text>
            <Text style={styles.statusText}>Platform: {Platform.OS}</Text>
          </View>
        </View>
      </View>

      {CONFIG.DEV_TOOLS.SHOW_DEBUG_INFO && (
        <View style={styles.debugInfo}>
          <Text style={styles.debugTitle}>Debug Information</Text>
          <Text style={styles.debugText}>
            API Base URL: {CONFIG.API_BASE_URL}
          </Text>
          <Text style={styles.debugText}>
            Timeout: {CONFIG.NETWORK.TIMEOUT}ms
          </Text>
          <Text style={styles.debugText}>
            Auto Sync:{' '}
            {CONFIG.FEATURES.AUTO_SYNC_ENABLED ? 'Enabled' : 'Disabled'}
          </Text>
        </View>
      )}
    </View>
  );
};

const App: React.FC = () => {
  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <HomeScreen />
      </NavigationContainer>
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 20,
  },
  header: {
    alignItems: 'center',
    paddingTop: 60,
    paddingBottom: 30,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#6c757d',
    marginBottom: 20,
  },
  debugBadge: {
    backgroundColor: '#ffc107',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  debugText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#212529',
  },
  testSection: {
    marginBottom: 40,
  },
  button: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 30,
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 20,
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  buttonDisabled: {
    backgroundColor: '#adb5bd',
    shadowOpacity: 0,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  loader: {
    marginRight: 8,
  },
  serverInfoCard: {
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e9ecef',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  serverInfoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#495057',
    marginBottom: 8,
  },
  serverInfoText: {
    fontSize: 14,
    color: '#6c757d',
    marginBottom: 4,
  },
  statusContainer: {
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#495057',
    marginBottom: 16,
  },
  statusGrid: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  statusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusIcon: {
    fontSize: 18,
    marginRight: 12,
    width: 24,
    textAlign: 'center',
  },
  statusText: {
    fontSize: 14,
    color: '#495057',
    flex: 1,
  },
  debugInfo: {
    backgroundColor: '#212529',
    padding: 16,
    borderRadius: 12,
    marginTop: 20,
  },
  debugTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 8,
  },
});

export default App;
