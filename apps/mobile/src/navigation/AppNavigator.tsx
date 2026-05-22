import React from 'react';
import {createStackNavigator} from '@react-navigation/stack';
import type {RootStackParamList} from './types';
import {useAuth} from '../contexts/AuthContext';
import {ActivityIndicator, View, StyleSheet} from 'react-native';

// Import screens
import {LoginScreen} from '../screens/LoginScreen';
import {HomeScreen} from '../screens/HomeScreen';
import {AddQuickScreen} from '../screens/AddQuickScreen';
import {SettingsScreen} from '../screens/SettingsScreen';
import {DevStoreScreen} from '../screens/DevStoreScreen';
import {NotificationPreviewScreen} from '../screens/NotificationPreviewScreen';
import {TaskDetailScreen} from '../screens/TaskDetailScreen';
import {LocationPickerScreen} from '../screens/LocationPickerScreen';
import {ContextFeatureTestScreen} from '../screens/ContextFeatureTestScreen';
import {SearchScreen} from '../screens/SearchScreen';
import {CalendarScreen} from '../screens/CalendarScreen';
import {StatsScreen} from '../screens/StatsScreen';

const Stack = createStackNavigator<RootStackParamList>();

// Auth stack – shown when the user is not signed in
const AuthStack = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="Login" component={LoginScreen} />
  </Stack.Navigator>
);

// App stack – shown when the user is signed in
const AppStack = () => (
  <Stack.Navigator
    screenOptions={{
      headerStyle: { backgroundColor: '#6366f1' },
      headerTintColor: '#fff',
      headerTitleStyle: { fontWeight: 'bold' },
    }}>
    <Stack.Screen name="Home" component={HomeScreen} options={{ title: "Don't Forget" }} />
    <Stack.Screen name="AddQuick" component={AddQuickScreen} options={{ title: 'Quick Reminder' }} />
    <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
    <Stack.Screen name="DevStore" component={DevStoreScreen} options={{ title: 'Dev Store' }} />
    <Stack.Screen
      name="NotificationPreview"
      component={NotificationPreviewScreen}
      options={{ title: 'Notification Test Center' }}
    />
    <Stack.Screen name="TaskDetail" component={TaskDetailScreen} options={{ title: 'Task Details' }} />
    <Stack.Screen name="LocationPicker" component={LocationPickerScreen} options={{ title: 'Location Picker' }} />
    <Stack.Screen
      name="ContextFeatureTest"
      component={ContextFeatureTestScreen}
      options={{ title: 'Context Feature Tests' }}
    />
    <Stack.Screen
      name="Search"
      component={SearchScreen}
      options={{ title: 'Search', headerShown: false }}
    />
    <Stack.Screen
      name="Calendar"
      component={CalendarScreen}
      options={{ title: 'Calendar' }}
    />
    <Stack.Screen
      name="Stats"
      component={StatsScreen}
      options={{ title: 'Statistics' }}
    />
  </Stack.Navigator>
);

export const AppNavigator: React.FC = () => {
  const {isAuthenticated, isLoading} = useAuth();

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  // Conditionally render the correct navigator stack.
  // React Navigation automatically handles the transition whenever
  // isAuthenticated changes (e.g., after sign-in or sign-out).
  return isAuthenticated ? <AppStack /> : <AuthStack />;
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
});