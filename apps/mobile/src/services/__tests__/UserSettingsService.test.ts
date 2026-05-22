import { UserSettingsService } from '../UserSettingsService';

var mockStorage: {
  set: jest.Mock;
  getString: jest.Mock;
  getBoolean: jest.Mock;
  getNumber: jest.Mock;
  delete: jest.Mock;
  clearAll: jest.Mock;
};

jest.mock('react-native-mmkv', () => {
  mockStorage = {
    set: jest.fn(),
    getString: jest.fn(),
    getBoolean: jest.fn(),
    getNumber: jest.fn(),
    delete: jest.fn(),
    clearAll: jest.fn(),
  };

  return {
    MMKV: jest.fn(() => mockStorage),
  };
});

describe('UserSettingsService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockStorage.getString.mockReturnValue(undefined);
    mockStorage.getBoolean.mockReturnValue(undefined);
    mockStorage.getNumber.mockReturnValue(undefined);
    (
      UserSettingsService as unknown as { instance: UserSettingsService | null }
    ).instance = null;
  });

  test('returns stored timezone when valid', () => {
    mockStorage.getString.mockReturnValue('America/Los_Angeles');

    const service = UserSettingsService.getInstance();

    expect(service.getTimezone()).toBe('America/Los_Angeles');
  });

  test('falls back to the device timezone when stored timezone is invalid', () => {
    mockStorage.getString.mockReturnValue('not/a-timezone');

    const service = UserSettingsService.getInstance();

    expect(service.getTimezone()).toBe(
      Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    );
  });

  test('sets manual timezone override flag', () => {
    const service = UserSettingsService.getInstance();

    service.setUserTimezone('America/New_York');

    expect(mockStorage.set).toHaveBeenCalledWith(
      'timezone',
      'America/New_York',
    );
    expect(mockStorage.set).toHaveBeenCalledWith(
      'timezoneOverrideEnabled',
      true,
    );
  });

  test('clears manual timezone override', () => {
    const service = UserSettingsService.getInstance();

    service.clearUserTimezoneOverride();

    expect(mockStorage.delete).toHaveBeenCalledWith('timezone');
    expect(mockStorage.set).toHaveBeenCalledWith(
      'timezoneOverrideEnabled',
      false,
    );
  });

  test('clamps quiet hours values into 0-23 and rounds', () => {
    const service = UserSettingsService.getInstance();

    service.setQuietHours({ startHour: -4.2, endHour: 24.9 });

    expect(mockStorage.set).toHaveBeenCalledWith('quietHoursStart', 0);
    expect(mockStorage.set).toHaveBeenCalledWith('quietHoursEnd', 23);
  });

  test('returns default quiet hours when storage is empty', () => {
    const service = UserSettingsService.getInstance();

    expect(service.getQuietHours()).toEqual({ startHour: 22, endHour: 7 });
  });

  test('updateSettings applies timezone and quiet hours in one call', () => {
    const service = UserSettingsService.getInstance();

    service.updateSettings({
      timezone: 'Europe/London',
      quietHours: { startHour: 21, endHour: 6 },
    });

    expect(mockStorage.set).toHaveBeenCalledWith('timezone', 'Europe/London');
    expect(mockStorage.set).toHaveBeenCalledWith(
      'timezoneOverrideEnabled',
      true,
    );
    expect(mockStorage.set).toHaveBeenCalledWith('quietHoursStart', 21);
    expect(mockStorage.set).toHaveBeenCalledWith('quietHoursEnd', 6);
  });
});
