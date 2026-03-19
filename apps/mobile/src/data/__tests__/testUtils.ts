import { DatabaseManager } from '../database';
import { ListRepo } from '../repos/ListRepo';
import { TaskRepo } from '../repos/TaskRepo';
import { ReminderRepo } from '../repos/ReminderRepo';
import { generateULID, now } from '@dontforget/shared';
import type { ULID } from '@dontforget/shared';

/**
 * In-memory database implementation for testing
 */
class TestDatabase {
  private data: Map<string, any[]> = new Map();

  constructor() {
    // Initialize empty tables
    this.data.set('users', []);
    this.data.set('lists', []);
    this.data.set('tasks', []);
    this.data.set('reminders', []);
    this.data.set('devices', []);
  }

  execute(query: string, params: any[] = []): any {
    // Simple INSERT parsing for tests
    const insertMatch = query.match(/INSERT INTO (\w+) \([^)]+\) VALUES \([^)]+\)/i);
    if (insertMatch) {
      const tableName = insertMatch[1];
      if (!tableName) return {};
      const table = this.data.get(tableName) || [];
      
      // Extract column names
      const columnsMatch = query.match(/\(([^)]+)\) VALUES/i);
      const columns = columnsMatch?.[1].split(',').map(col => col.trim()) || [];
      
      // Create row object
      const row: any = {};
      columns.forEach((col, index) => {
        row[col] = params[index];
      });
      
      table.push(row);
      return { insertId: table.length };
    }

    // Simple UPDATE parsing
    const updateMatch = query.match(/UPDATE (\w+) SET (.+) WHERE (.+)/i);
    if (updateMatch) {
      const tableName = updateMatch[1];
      const table = this.data.get(tableName) || [];
      
      // Find matching rows (simple id match for tests)
      const whereClause = updateMatch[3];
      const idMatch = whereClause.match(/id = \?/);
      if (idMatch) {
        const targetId = params[params.length - 1]; // ID is last param
        const rowIndex = table.findIndex(row => row.id === targetId);
        if (rowIndex >= 0) {
          // Update row (simplified)
          const setClause = updateMatch[2];
          const updates = setClause.split(',').map(u => u.trim());
          let paramIndex = 0;
          
          updates.forEach(update => {
            const [column] = update.split('=').map(s => s.trim());
            if (paramIndex < params.length - 1) {
              table[rowIndex][column] = params[paramIndex];
              paramIndex++;
            }
          });
        }
      }
      return { changes: 1 };
    }

    // Simple DELETE parsing
    const deleteMatch = query.match(/DELETE FROM (\w+) WHERE (.+)/i);
    if (deleteMatch) {
      const tableName = deleteMatch[1];
      const table = this.data.get(tableName) || [];
      
      const whereClause = deleteMatch[2];
      const idMatch = whereClause.match(/id = \?/);
      if (idMatch && params.length > 0) {
        const targetId = params[0];
        const index = table.findIndex(row => row.id === targetId);
        if (index >= 0) {
          table.splice(index, 1);
          
          // Cascade delete for reminders when task is deleted
          if (tableName === 'tasks') {
            const reminders = this.data.get('reminders') || [];
            for (let i = reminders.length - 1; i >= 0; i--) {
              if (reminders[i].taskId === targetId) {
                reminders.splice(i, 1);
              }
            }
          }
        }
      }
      return { changes: 1 };
    }

    // Handle SELECT queries
    const selectMatch = query.match(/SELECT (.+) FROM (\w+)(.*)$/i);
    if (selectMatch) {
      const columns = selectMatch[1]?.trim();
      const tableName = selectMatch[2];
      const whereClause = selectMatch[3] || '';
      
      if (!tableName || !columns) {
        return { rows: { _array: [] } };
      }
    
      let table = [...(this.data.get(tableName) || [])];

      // Handle WHERE clause (simplified)
      if (whereClause.includes('WHERE')) {
        if (whereClause.includes('id = ?') && params.length > 0) {
          table = table.filter(row => row.id === params[0]);
        } else if (whereClause.includes('userId = ?') && params.length > 0) {
          table = table.filter(row => row.userId === params[0]);
        } else if (whereClause.includes('taskId = ?') && params.length > 0) {
          table = table.filter(row => row.taskId === params[0]);
        } else if (whereClause.includes('listId = ?') && params.length > 0) {
          table = table.filter(row => row.listId === params[0]);
        } else if (whereClause.includes('nextFireTs <= ?') && params.length > 0) {
          table = table.filter(row => row.nextFireTs <= params[0]);
        }
      }

      // Handle COUNT queries
      if (columns.includes('COUNT(*)')) {
        return { rows: { _array: [{ count: table.length }] } };
      }

      // Handle ORDER BY (simplified)
      if (whereClause.includes('ORDER BY')) {
        if (whereClause.includes('sortOrder ASC')) {
          table.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
        } else if (whereClause.includes('priority DESC')) {
          table.sort((a, b) => (b.priority || 0) - (a.priority || 0));
        }
      }

      return { rows: { _array: table } };
    }
    
    return {};
  }

  reset(): void {
    this.data.clear();
    this.data.set('users', []);
    this.data.set('lists', []);
    this.data.set('tasks', []);
    this.data.set('reminders', []);
    this.data.set('devices', []);
  }
}

/**
 * Test database manager that uses in-memory storage
 */
export class TestDatabaseManager extends DatabaseManager {
  private testDb = new TestDatabase();

  override async init(): Promise<void> {
    // Override to skip actual database initialization
  }

  override getDb(): any {
    return this.testDb;
  }

  override async resetDatabase(): Promise<void> {
    this.testDb.reset();
  }
}

/**
 * Setup test environment
 */
export function setupTestDb(): {
  dbManager: TestDatabaseManager;
  listRepo: ListRepo;
  taskRepo: TaskRepo;
  reminderRepo: ReminderRepo;
  testUserId: ULID;
} {
  const dbManager = new TestDatabaseManager();
  
  // Replace global database manager for tests
  (globalThis as any).testDbManager = dbManager;
  
  const listRepo = new ListRepo();
  const taskRepo = new TaskRepo();
  const reminderRepo = new ReminderRepo();
  const testUserId = generateULID();

  // Override the database manager getter in repositories
  Object.defineProperty(listRepo, 'db', {
    get: () => dbManager.getDb(),
  });
  Object.defineProperty(taskRepo, 'db', {
    get: () => dbManager.getDb(),
  });
  Object.defineProperty(reminderRepo, 'db', {
    get: () => dbManager.getDb(),
  });

  return { dbManager, listRepo, taskRepo, reminderRepo, testUserId };
}

/**
 * Create test data helpers
 */
export const createTestList = (userId: ULID, overrides: any = {}) => ({
  userId,
  name: 'Test List',
  sortOrder: 0,
  ...overrides,
});

export const createTestTask = (userId: ULID, overrides: any = {}) => ({
  userId,
  title: 'Test Task',
  status: 'pending' as const,
  priority: 1,
  ...overrides,
});

export const createTestReminder = (taskId: ULID, overrides: any = {}) => ({
  taskId,
  type: 'time' as const,
  whenTs: now(),
  nextFireTs: now(),
  ...overrides,
});