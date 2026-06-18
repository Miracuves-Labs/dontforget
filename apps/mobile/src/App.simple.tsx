import React from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {StyleSheet, View, Text, TouchableOpacity, Alert} from 'react-native';

// Simple Home Screen without native dependencies
const HomeScreen = () => {
  const testBackendConnection = async () => {
    try {
      // Test the backend connection
      const response = await fetch('http://localhost:3000/api/health');
      const data = await response.json();
      Alert.alert('Backend Test', `✅ Connected! Status: ${data.status}`);
    } catch (error) {
      Alert.alert('Backend Test', `❌ Failed to connect: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Don't Forget App</Text>
      <Text style={styles.subtitle}>Testing Core Functionality</Text>
      
      <TouchableOpacity style={styles.button} onPress={testBackendConnection}>
        <Text style={styles.buttonText}>Test Backend Connection</Text>
      </TouchableOpacity>
      
      <View style={styles.statusContainer}>
        <Text style={styles.statusText}>✅ React Navigation: Working</Text>
        <Text style={styles.statusText}>✅ Safe Area: Working</Text>
        <Text style={styles.statusText}>🔄 Backend: Press button to test</Text>
      </View>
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
  button: {
    backgroundColor: '#007AFF',
    borderRadius: 8,
    marginBottom: 40,
    paddingHorizontal: 30,
    paddingVertical: 15,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  container: {
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  statusContainer: {
    alignItems: 'flex-start',
  },
  statusText: {
    color: '#555',
    fontSize: 14,
    marginBottom: 8,
  },
  subtitle: {
    color: '#666',
    fontSize: 16,
    marginBottom: 40,
  },
  title: {
    color: '#333',
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 10,
  },
});

export default App;