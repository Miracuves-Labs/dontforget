export enum AndroidImportance { DEFAULT = 3, HIGH = 4 }
export enum AndroidCategory { REMINDER = 'reminder' }
export enum TriggerType { TIMESTAMP = 1 }
export enum AuthorizationStatus { DENIED = 0, AUTHORIZED = 1 }
export enum EventType { ACTION_PRESS = 1 }
export enum AndroidNotificationSetting { ENABLED = 1, DISABLED = 0 }

const notifee = {
  requestPermission: async () => ({ authorizationStatus: AuthorizationStatus.AUTHORIZED }),
  displayNotification: async () => {},
  onForegroundEvent: (_: any) => () => {},
  onBackgroundEvent: (_: any) => {},
  createChannel: async (c: any) => c.id || 'default',
  setNotificationCategories: async (_: any) => {},
  getNotificationSettings: async () => ({ authorizationStatus: AuthorizationStatus.AUTHORIZED, android: { alarm: AndroidNotificationSetting.ENABLED } }),
  openAlarmPermissionSettings: async () => {},
  createTriggerNotification: async () => {},
  cancelNotification: async () => {},
  getTriggerNotifications: async () => [],
};

export default notifee as any;
