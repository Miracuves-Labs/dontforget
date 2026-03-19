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

const Stack = createStackNavigator<RootStackParamList>();

export const AppNavigator: React.FC = () => {
  const {isAuthenticated, isLoading} = useAuth();

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  return (
    <Stack.Navigator
      initialRouteName={isAuthenticated ? "Home" : "Login"}
      screenOptions={{
        headerStyle: {
          backgroundColor: '#6366f1',
        },
        headerTintColor: '#fff',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
      }}>
      <Stack.Screen
        name="Login"
        component={LoginScreen}
        options={{title: 'Sign In', headerShown: false}}
      />
      <Stack.Screen
        name="Home"
        component={HomeScreen}
        options={{title: "Don't Forget"}}
      />
      <Stack.Screen
        name="AddQuick"
        component={AddQuickScreen}
        options={{title: 'Quick Reminder'}}
      />
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{title: 'Settings'}}
      />
      <Stack.Screen
        name="DevStore"
        component={DevStoreScreen}
        options={{title: 'Dev Store'}}
      />
      <Stack.Screen
        name="NotificationPreview"
        component={NotificationPreviewScreen}
        options={{title: 'Notification Test Center'}}
      />
      <Stack.Screen
        name="TaskDetail"
        component={TaskDetailScreen}
        options={{title: 'Task Details'}}
      />
        <Stack.Screen
          name="LocationPicker"
          component={LocationPickerScreen}
          options={{title: 'Location Picker'}}
        />
        <Stack.Screen
          name="ContextFeatureTest"
          component={ContextFeatureTestScreen}
          options={{title: 'Context Feature Tests'}}
        />
    </Stack.Navigator>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
});