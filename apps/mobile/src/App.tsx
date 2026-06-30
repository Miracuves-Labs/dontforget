import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './contexts/AuthContext';
import { UserSettingsProvider } from './contexts/UserSettingsContext';
import { AppNavigator } from './navigation/AppNavigator';

const App = () => (
  <SafeAreaProvider>
    <AuthProvider>
      <UserSettingsProvider>
        <NavigationContainer>
          <AppNavigator />
        </NavigationContainer>
      </UserSettingsProvider>
    </AuthProvider>
  </SafeAreaProvider>
);

export default App;