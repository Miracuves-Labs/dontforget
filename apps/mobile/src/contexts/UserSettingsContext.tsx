import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import {
  UserSettingsService,
  userSettingsService,
  type QuietHours,
} from '../services/UserSettingsService';

interface UserSettingsContextType {
  timezone: string;
  setTimezone: (timezone: string) => void;
  quietHours: QuietHours;
  setQuietHours: (quietHours: QuietHours) => void;
  refreshSettings: () => void;
}

const UserSettingsContext = createContext<UserSettingsContextType | undefined>(
  undefined,
);

interface UserSettingsProviderProps {
  children: ReactNode;
  service?: UserSettingsService;
}

export const UserSettingsProvider: React.FC<UserSettingsProviderProps> = ({
  children,
  service = userSettingsService,
}) => {
  const [timezone, setTimezoneState] = useState<string>(() =>
    service.getTimezone(),
  );
  const [quietHours, setQuietHoursState] = useState<QuietHours>(() =>
    service.getQuietHours(),
  );

  const refreshSettings = useCallback(() => {
    setTimezoneState(service.getTimezone());
    setQuietHoursState(service.getQuietHours());
  }, [service]);

  const setTimezone = useCallback(
    (nextTimezone: string) => {
      service.setUserTimezone(nextTimezone);
      setTimezoneState(service.getTimezone());
    },
    [service],
  );

  const setQuietHours = useCallback(
    (nextQuietHours: QuietHours) => {
      service.setQuietHours(nextQuietHours);
      setQuietHoursState(service.getQuietHours());
    },
    [service],
  );

  const value = useMemo<UserSettingsContextType>(
    () => ({
      timezone,
      setTimezone,
      quietHours,
      setQuietHours,
      refreshSettings,
    }),
    [timezone, setTimezone, quietHours, setQuietHours, refreshSettings],
  );

  return (
    <UserSettingsContext.Provider value={value}>
      {children}
    </UserSettingsContext.Provider>
  );
};

export const useUserSettings = (): UserSettingsContextType => {
  const context = useContext(UserSettingsContext);
  if (!context) {
    throw new Error(
      'useUserSettings must be used within a UserSettingsProvider',
    );
  }
  return context;
};
