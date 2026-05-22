// Jest types are automatically included
declare global {
  // eslint-disable-next-line no-var
  var mockLocationService: any;
  var mockCalendarService: any;
  var mockVoiceService: any;
}
import 'react-native-gesture-handler/jestSetup';

const createMockSqliteDatabase = () => {
  const tables = new Map<string, any[]>([
    ['users', []],
    ['lists', []],
    ['tasks', []],
    ['reminders', []],
    ['devices', []],
  ]);

  const ensureTable = (tableName: string) => {
    if (!tables.has(tableName)) {
      tables.set(tableName, []);
    }
    return tables.get(tableName)!;
  };

  const filterRows = (rows: any[], clause: string, params: any[]) => {
    if (!clause.includes('WHERE')) {
      return [...rows];
    }

    let filteredRows = [...rows];
    let paramIndex = 0;
    const conditions = clause
      .split(/ORDER BY|GROUP BY|LIMIT/i)[0]
      .replace(/^.*WHERE/i, '')
      .split(/AND/i)
      .map(condition => condition.trim())
      .filter(Boolean);

    for (const condition of conditions) {
      if (condition.includes('id = ?')) {
        const value = params[paramIndex++];
        filteredRows = filteredRows.filter(row => row.id === value);
        continue;
      }

      if (condition.includes('userId = ?')) {
        const value = params[paramIndex++];
        filteredRows = filteredRows.filter(row => row.userId === value);
        continue;
      }

      if (condition.includes('taskId = ?')) {
        const value = params[paramIndex++];
        filteredRows = filteredRows.filter(row => row.taskId === value);
        continue;
      }

      if (condition.includes('listId = ?')) {
        const value = params[paramIndex++];
        filteredRows = filteredRows.filter(row => row.listId === value);
        continue;
      }

      if (condition.includes('status = ?')) {
        const value = params[paramIndex++];
        filteredRows = filteredRows.filter(row => row.status === value);
        continue;
      }

      if (condition.includes('type = ?')) {
        const value = params[paramIndex++];
        filteredRows = filteredRows.filter(row => row.type === value);
        continue;
      }

      if (condition.includes('nextFireTs <= ?')) {
        const value = params[paramIndex++];
        filteredRows = filteredRows.filter(row => row.nextFireTs <= value);
        continue;
      }

      if (condition.includes('nextFireTs BETWEEN ? AND ?')) {
        const start = params[paramIndex++];
        const end = params[paramIndex++];
        filteredRows = filteredRows.filter(
          row => row.nextFireTs >= start && row.nextFireTs <= end,
        );
      }
    }

    return filteredRows;
  };

  const sortRows = (rows: any[], clause: string) => {
    const sortedRows = [...rows];

    if (clause.includes('sortOrder ASC')) {
      sortedRows.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
      return sortedRows;
    }

    if (clause.includes('priority DESC') && clause.includes('createdAt DESC')) {
      sortedRows.sort((a, b) => {
        const priorityDiff = (b.priority || 0) - (a.priority || 0);
        if (priorityDiff !== 0) {
          return priorityDiff;
        }
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      });
      return sortedRows;
    }

    if (clause.includes('nextFireTs ASC')) {
      sortedRows.sort((a, b) => String(a.nextFireTs || '').localeCompare(String(b.nextFireTs || '')));
    }

    return sortedRows;
  };

  return {
    async execute(query: string, params: any[] = []) {
      const normalizedQuery = query.replace(/\s+/g, ' ').trim();

      if (/^(CREATE TABLE|CREATE INDEX|ALTER TABLE)/i.test(normalizedQuery)) {
        return { rows: { _array: [] } };
      }

      const dropTableMatch = normalizedQuery.match(/^DROP TABLE IF EXISTS (\w+)$/i);
      if (dropTableMatch) {
        tables.set(dropTableMatch[1], []);
        return { rows: { _array: [] } };
      }

      const insertMatch = normalizedQuery.match(/INSERT INTO (\w+) \(([^)]+)\) VALUES \([^)]+\)/i);
      if (insertMatch) {
        const tableName = insertMatch[1];
        const columns = insertMatch[2].split(',').map(column => column.trim());
        const table = ensureTable(tableName);
        const row: Record<string, unknown> = {};

        columns.forEach((column, index) => {
          row[column] = params[index] ?? null;
        });

        if (tableName === 'reminders') {
          const tasks = ensureTable('tasks');
          if (!tasks.some(task => task.id === row.taskId)) {
            throw new Error('FOREIGN KEY constraint failed');
          }
        }

        table.push(row);
        return { rows: { _array: [] }, insertId: table.length };
      }

      const updateMatch = normalizedQuery.match(/UPDATE (\w+) SET (.+) WHERE (.+)/i);
      if (updateMatch) {
        const table = ensureTable(updateMatch[1]);
        const updates = updateMatch[2].split(',').map(update => update.trim());
        const whereParams = params.slice(updates.length);
        const matchingRows = filterRows(table, `WHERE ${updateMatch[3]}`, whereParams);

        for (const row of matchingRows) {
          let paramIndex = 0;
          for (const update of updates) {
            const [column] = update.split('=').map(part => part.trim());
            row[column] = params[paramIndex++] ?? null;
          }
        }

        return { rows: { _array: [] }, changes: matchingRows.length };
      }

      const deleteAllMatch = normalizedQuery.match(/^DELETE FROM (\w+)$/i);
      if (deleteAllMatch) {
        tables.set(deleteAllMatch[1], []);
        return { rows: { _array: [] }, changes: 1 };
      }

      const deleteMatch = normalizedQuery.match(/DELETE FROM (\w+) WHERE (.+)/i);
      if (deleteMatch) {
        const tableName = deleteMatch[1];
        const table = ensureTable(tableName);
        const matchingRows = filterRows(table, `WHERE ${deleteMatch[2]}`, params);

        for (const row of matchingRows) {
          const index = table.findIndex(existingRow => existingRow === row);
          if (index >= 0) {
            const [deletedRow] = table.splice(index, 1);
            if (tableName === 'tasks') {
              const reminders = ensureTable('reminders');
              for (let reminderIndex = reminders.length - 1; reminderIndex >= 0; reminderIndex--) {
                if (reminders[reminderIndex].taskId === deletedRow.id) {
                  reminders.splice(reminderIndex, 1);
                }
              }
            }
          }
        }

        return { rows: { _array: [] }, changes: matchingRows.length };
      }

      const nextOrderMatch = normalizedQuery.match(/SELECT COALESCE\(MAX\(sortOrder\), -1\) \+ 1 as nextOrder FROM (\w+) WHERE userId = \?/i);
      if (nextOrderMatch) {
        const rows = ensureTable(nextOrderMatch[1]).filter(row => row.userId === params[0]);
        const nextOrder = rows.length === 0 ? 0 : Math.max(...rows.map(row => row.sortOrder || 0)) + 1;
        return { rows: { _array: [{ nextOrder }] } };
      }

      const selectMatch = normalizedQuery.match(/SELECT (.+) FROM (\w+)(.*)$/i);
      if (selectMatch) {
        const columns = selectMatch[1].trim();
        const tableName = selectMatch[2];
        const clause = selectMatch[3] || '';
        let rows = filterRows(ensureTable(tableName), clause, params);

        if (columns.includes('COUNT(*)')) {
          return { rows: { _array: [{ count: rows.length }] } };
        }

        rows = sortRows(rows, clause);
        return { rows: { _array: rows } };
      }

      return { rows: { _array: [] } };
    },
  };
};

const mockSqliteDatabase = createMockSqliteDatabase();

// Global test utilities
globalThis.mockLocationService = {
  startMonitoring: jest.fn(() => ({ success: true })),
  stopMonitoring: jest.fn(() => ({ success: true })),
  getCurrentLocation: jest.fn(() => Promise.resolve({
    success: true,
    data: { latitude: 37.7749, longitude: -122.4194, accuracy: 10 }
  })),
  calculateDistance: jest.fn(() => 1000),
  getMonitoredRegions: jest.fn(() => []),
  clearAllRegions: jest.fn(),
  checkPermissions: jest.fn(() => Promise.resolve({
    location: 'granted',
    backgroundLocation: 'granted',
    canUseGeofencing: true
  })),
  requestPermissions: jest.fn(() => Promise.resolve({ success: true, data: { granted: true } })),
  initialize: jest.fn(() => Promise.resolve({ success: true })),
  cleanup: jest.fn(() => Promise.resolve({ success: true })),
  handleGeofenceEnter: jest.fn(() => Promise.resolve({ success: true })),
};

globalThis.mockCalendarService = {
  connectProvider: jest.fn(() => Promise.resolve({ success: true })),
  getProviders: jest.fn(() => Promise.resolve([
    { id: 'google', name: 'Google', isConnected: false },
    { id: 'microsoft', name: 'Microsoft', isConnected: false }
  ])),
  getBusyTimeSlots: jest.fn(() => Promise.resolve({ success: true, data: [] })),
  isTimeConflicting: jest.fn(() => Promise.resolve({
    success: true,
    data: { hasConflict: false, conflictingEvents: [] }
  })),
  initialize: jest.fn(() => Promise.resolve({ success: true })),
};

globalThis.mockVoiceService = {
  initialize: jest.fn(() => Promise.resolve({ success: true })),
  startListening: jest.fn(() => Promise.resolve({ success: true })),
  stopListening: jest.fn(() => Promise.resolve({ success: true })),
  setCallbacks: jest.fn(),
  getState: jest.fn(() => 'inactive'),
  getCurrentTranscript: jest.fn(() => ''),
  checkPermissions: jest.fn(() => Promise.resolve({
    microphone: 'granted',
    speechRecognition: 'granted',
    canUseVoice: true
  })),
  requestPermissions: jest.fn(() => Promise.resolve({ success: true, data: { granted: true } })),
};

// Mock react-native-mmkv
jest.mock('react-native-mmkv', () => {
  const store = new Map<string, unknown>();

  return {
    MMKV: jest.fn(() => ({
      set: jest.fn((key: string, value: unknown) => {
        store.set(key, value);
      }),
      getString: jest.fn((key: string) => {
        const value = store.get(key);
        return typeof value === 'string' ? value : undefined;
      }),
      getBoolean: jest.fn((key: string) => {
        const value = store.get(key);
        return typeof value === 'boolean' ? value : undefined;
      }),
      getNumber: jest.fn((key: string) => {
        const value = store.get(key);
        return typeof value === 'number' ? value : undefined;
      }),
      delete: jest.fn((key: string) => {
        store.delete(key);
      }),
      clearAll: jest.fn(() => {
        store.clear();
      }),
    })),
  };
});

// Mock react-native-quick-sqlite
jest.mock('react-native-quick-sqlite', () => ({
  open: jest.fn(() => mockSqliteDatabase),
  execute: jest.fn(),
  executeSql: jest.fn(),
  QuickSQLite: {},
}));

// Mock react-native-geolocation-service
jest.mock('react-native-geolocation-service', () => ({
  watchPosition: jest.fn(),
  getCurrentPosition: jest.fn((success) => {
    success({
      coords: {
        latitude: 37.7749,
        longitude: -122.4194,
        accuracy: 10,
        altitude: null,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
      },
      timestamp: Date.now(),
    });
  }),
  clearWatch: jest.fn(),
  requestAuthorization: jest.fn(() => Promise.resolve('granted')),
}));

// Mock react-native-app-auth
jest.mock('react-native-app-auth', () => ({
  authorize: jest.fn(() => Promise.resolve({
    accessToken: 'mock-access-token',
    refreshToken: 'mock-refresh-token',
    tokenType: 'Bearer',
    scopes: ['calendar.readonly'],
  })),
  refresh: jest.fn(() => Promise.resolve({
    accessToken: 'mock-new-access-token',
    refreshToken: 'mock-new-refresh-token',
  })),
}));

// Mock react-native-keychain
jest.mock('react-native-keychain', () => ({
  setInternetCredentials: jest.fn(() => Promise.resolve(true)),
  getInternetCredentials: jest.fn(() => Promise.resolve({
    username: 'calendar_tokens',
    password: JSON.stringify({
      google: { accessToken: 'mock-token', refreshToken: 'mock-refresh' },
    }),
  })),
  resetInternetCredentials: jest.fn(() => Promise.resolve(true)),
}));

// Mock @react-native-voice/voice
jest.mock('@react-native-voice/voice', () => ({
  onSpeechStart: jest.fn(),
  onSpeechRecognized: jest.fn(),
  onSpeechEnd: jest.fn(),
  onSpeechError: jest.fn(),
  onSpeechResults: jest.fn(),
  onSpeechPartialResults: jest.fn(),
  isAvailable: jest.fn(() => Promise.resolve(true)),
  start: jest.fn(() => Promise.resolve()),
  stop: jest.fn(() => Promise.resolve()),
  destroy: jest.fn(() => Promise.resolve()),
  removeAllListeners: jest.fn(),
}));

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
  clear: jest.fn(() => Promise.resolve()),
}));
