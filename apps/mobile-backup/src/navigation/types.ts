export type RootStackParamList = {
  Login: undefined;
  Home: undefined;
  AddQuick: undefined;
  Settings: undefined;
  DevStore: undefined;
  NotificationPreview: undefined;
  TaskDetail: { taskId: string };
  SharedList: { listId: string };
  LocationPicker: { 
    taskId: string; 
    onLocationSelected?: (location: { latitude: number; longitude: number; radius: number; label: string }) => void;
  };
  ContextFeatureTest: undefined;
};

import type { StackScreenProps } from '@react-navigation/stack';

export type RootStackScreenProps<Screen extends keyof RootStackParamList> = 
  StackScreenProps<RootStackParamList, Screen>;
