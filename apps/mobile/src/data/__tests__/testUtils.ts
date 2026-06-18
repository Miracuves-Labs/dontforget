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

  private filterRows(table: any[], whereClause: string, params: any[]): any[] {
    let filteredRows = [...table];

    if (!whereClause.includes('WHERE')) {
      return filteredRows;
    }

    let paramIndex = 0;
    const conditions = whereClause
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

      if (condition.includes('listId IS NULL')) {
        filteredRows = filteredRows.filter(row => row.listId === null);
        continue;
      }

      if (condition.includes('nextFireTs <= ?')) {
        const value = params[paramIndex++];
        filteredRows = filteredRows.filter(row => row.nextFireTs <= value);
        continue;
      }
    }

    return filteredRows;
  }

  private sortRows(rows: any[], clause: string): any[] {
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
      return sortedRows;
    }

    return sortedRows;
  }

  constructor() {
    // Initialize empty tables
    this.data.set('users', []);
    this.data.set('lists', []);
    this.data.set('tasks', []);
    this.data.set('reminders', []);
    this.data.set('devices', []);
  }

  execute(query: string, params: any[] = []): any {
    const normalizedQuery = query.replace(/\s+/g, ' ').trim();

    // Simple INSERT parsing for tests
    const insertMatch = normalizedQuery.match(/INSERT INTO (\w+) \([^)]+\) VALUES \([^)]+\)/i);
    if (insertMatch) {
      const tableName = insertMatch[1];
      if (!tableName) {return {};}
      const table = this.data.get(tableName) || [];
      
      // Extract column names
      const columnsMatch = normalizedQuery.match(/\(([^)]+)\) VALUES/i);
      const columns = columnsMatch?.[1].split(',').map(col => col.trim()) || [];
      
      // Create row object
      const row: any = {};
      columns.forEach((col, index) => {
        row[col] = params[index];
      });
      
      table.push(row);
      return { insertId: table.length };
    }

    const nextOrderMatch = normalizedQuery.match(/SELECT COALESCE\(MAX\(sortOrder\), -1\) \+ 1 as nextOrder FROM (\w+) WHERE userId = \?/i);
    if (nextOrderMatch) {
      const tableName = nextOrderMatch[1];
      const userId = params[0];
      const rows = (this.data.get(tableName) || []).filter(row => row.userId === userId);
      const nextOrder = rows.length === 0
        ? 0
        : Math.max(...rows.map(row => row.sortOrder || 0)) + 1;
      return { rows: { _array: [{ nextOrder }] } };
    }

    // Simple UPDATE parsing
    const updateMatch = normalizedQuery.match(/UPDATE (\w+) SET (.+) WHERE (.+)/i);
    if (updateMatch) {
      const tableName = updateMatch[1];
      const table = this.data.get(tableName) || [];

      const setClause = updateMatch[2];
      const updates = setClause.split(',').map(update => update.trim());
      const whereClause = updateMatch[3];
      const whereParams = params.slice(updates.length);
      const matchingRows = this.filterRows(table, `WHERE ${whereClause}`, whereParams);

      for (const row of matchingRows) {
        let paramIndex = 0;
        updates.forEach(update => {
          const [column] = update.split('=').map(segment => segment.trim());
          row[column] = params[paramIndex++];
        });
      }
      return { changes: matchingRows.length };
    }

    // Simple DELETE parsing
    const deleteAllMatch = normalizedQuery.match(/DELETE FROM (\w+)$/i);
    if (deleteAllMatch) {
      const tableName = deleteAllMatch[1];
      this.data.set(tableName, []);
      return { changes: 1 };
    }

    const deleteMatch = normalizedQuery.match(/DELETE FROM (\w+) WHERE (.+)/i);
    if (deleteMatch) {
      const tableName = deleteMatch[1];
      const table = this.data.get(tableName) || [];

      const matchingRows = this.filterRows(table, `WHERE ${deleteMatch[2]}`, params);
      for (const row of matchingRows) {
        const index = table.findIndex(existingRow => existingRow === row);
        if (index >= 0) {
          const [deletedRow] = table.splice(index, 1);

          if (tableName === 'tasks') {
            const reminders = this.data.get('reminders') || [];
            for (let i = reminders.length - 1; i >= 0; i--) {
              if (reminders[i].taskId === deletedRow.id) {
                reminders.splice(i, 1);
              }
            }
          }
        }
      }
      return { changes: matchingRows.length };
    }

    // Handle SELECT queries
    const selectMatch = normalizedQuery.match(/SELECT (.+) FROM (\w+)(.*)$/i);
    if (selectMatch) {
      const columns = selectMatch[1]?.trim();
      const tableName = selectMatch[2];
      const whereClause = selectMatch[3] || '';
      
      if (!tableName || !columns) {
        return { rows: { _array: [] } };
      }
    
      let table = this.filterRows(this.data.get(tableName) || [], whereClause, params);

      // Handle COUNT queries
      if (columns.includes('COUNT(*)')) {
        return { rows: { _array: [{ count: table.length }] } };
      }

      table = this.sortRows(table, whereClause);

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