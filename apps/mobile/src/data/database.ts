import { open, QuickSQLite } from 'react-native-quick-sqlite';
import { MMKV } from 'react-native-mmkv';

export interface Database {
  execute(query: string, params?: any[]): any;
}

export class DatabaseManager {
  private db: Database | null = null;
  private mmkv: MMKV;
  private readonly dbName = 'dontforget.db';

  constructor() {
    this.mmkv = new MMKV({ id: 'dontforget-settings' });
  }

  /**
   * Initialize the database and run migrations
   */
  async init(): Promise<void> {
    try {
      // Open the database
      this.db = await open({
        name: this.dbName,
        location: 'default',
      });

      // Run migrations
      await this.runMigrations();
    } catch (error) {
      console.error('Failed to initialize database:', error);
      throw new Error(`Database initialization failed: ${error}`);
    }
  }

  /**
   * Get the database instance
   */
  getDb(): Database {
    if (!this.db) {
      throw new Error('Database not initialized. Call init() first.');
    }
    return this.db;
  }

  /**
   * Get current database version
   */
  private getCurrentVersion(): number {
    return this.mmkv.getNumber('db_version') ?? 0;
  }

  /**
   * Set database version
   */
  private setCurrentVersion(version: number): void {
    this.mmkv.set('db_version', version);
  }

  /**
   * Run database migrations
   */
  private async runMigrations(): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const currentVersion = this.getCurrentVersion();
    const targetVersion = 3; // Current latest version

    console.log(`Database version: ${currentVersion}, target: ${targetVersion}`);

    for (let version = currentVersion + 1; version <= targetVersion; version++) {
      console.log(`Running migration to version ${version}`);
      await this.runMigration(version);
      this.setCurrentVersion(version);
      console.log(`Migration to version ${version} completed`);
    }
  }

  /**
   * Run a specific migration
   */
  private async runMigration(version: number): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    switch (version) {
      case 1:
        await this.migration_v1();
        break;
      case 2:
        await this.migration_v2();
        break;
      case 3:
        await this.migration_v3();
        break;
      default:
        throw new Error(`Unknown migration version: ${version}`);
    }
  }

  /**
   * Migration v1: Initial schema
   */
  private async migration_v1(): Promise<void> {
    if (!this.db) return;

    const migrations = [
      // Users table
      `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        tz TEXT NOT NULL,
        createdAt TEXT NOT NULL
      )`,

      // Lists table
      `CREATE TABLE IF NOT EXISTS lists (
        id TEXT PRIMARY KEY,
        userId TEXT NOT NULL,
        name TEXT NOT NULL,
        sortOrder INTEGER NOT NULL DEFAULT 0,
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL,
        FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
      )`,

      // Tasks table
      `CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        userId TEXT NOT NULL,
        listId TEXT,
        title TEXT NOT NULL,
        notes TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        priority INTEGER NOT NULL DEFAULT 1,
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL,
        FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (listId) REFERENCES lists(id) ON DELETE SET NULL
      )`,

      // Reminders table
      `CREATE TABLE IF NOT EXISTS reminders (
        id TEXT PRIMARY KEY,
        taskId TEXT NOT NULL,
        type TEXT NOT NULL,
        whenTs TEXT NOT NULL,
        repeatRule TEXT,
        geoLat REAL,
        geoLng REAL,
        radiusM INTEGER,
        lastFiredTs TEXT,
        nextFireTs TEXT NOT NULL,
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL,
        FOREIGN KEY (taskId) REFERENCES tasks(id) ON DELETE CASCADE
      )`,

      // Devices table
      `CREATE TABLE IF NOT EXISTS devices (
        id TEXT PRIMARY KEY,
        userId TEXT NOT NULL,
        platform TEXT NOT NULL,
        pushToken TEXT,
        lastSeenAt TEXT NOT NULL,
        FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
      )`,

      // Indexes for better performance
      `CREATE INDEX IF NOT EXISTS idx_lists_userId ON lists(userId)`,
      `CREATE INDEX IF NOT EXISTS idx_lists_sortOrder ON lists(sortOrder)`,
      `CREATE INDEX IF NOT EXISTS idx_tasks_userId ON tasks(userId)`,
      `CREATE INDEX IF NOT EXISTS idx_tasks_listId ON tasks(listId)`,
      `CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status)`,
      `CREATE INDEX IF NOT EXISTS idx_reminders_taskId ON reminders(taskId)`,
      `CREATE INDEX IF NOT EXISTS idx_reminders_nextFireTs ON reminders(nextFireTs)`,
      `CREATE INDEX IF NOT EXISTS idx_reminders_type ON reminders(type)`,
      `CREATE INDEX IF NOT EXISTS idx_devices_userId ON devices(userId)`,
    ];

    for (const sql of migrations) {
      await this.db.execute(sql);
    }
  }

  /**
   * Migration v2: Add additional indexes and constraints
   */
  private async migration_v2(): Promise<void> {
    if (!this.db) return;

    const migrations = [
      // Add unique constraint on list name per user
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_lists_userId_name ON lists(userId, name)`,
      
      // Add compound index for finding due reminders
      `CREATE INDEX IF NOT EXISTS idx_reminders_due ON reminders(nextFireTs, type) WHERE nextFireTs <= datetime('now')`,
      
      // Add index for task priority and status
      `CREATE INDEX IF NOT EXISTS idx_tasks_priority_status ON tasks(priority, status)`,
    ];

    for (const sql of migrations) {
      await this.db.execute(sql);
    }
  }

  /**
   * Migration v3: Add notification fields to reminders
   */
  private async migration_v3(): Promise<void> {
    if (!this.db) return;

    const migrations = [
      // Add quiet hours and notification fields to reminders table
      `ALTER TABLE reminders ADD COLUMN shiftedByQuietHours INTEGER`,
      `ALTER TABLE reminders ADD COLUMN lastShiftReason TEXT`,
      `ALTER TABLE reminders ADD COLUMN notificationId TEXT`,
      
      // Add index for notification cleanup
      `CREATE INDEX IF NOT EXISTS idx_reminders_notificationId ON reminders(notificationId) WHERE notificationId IS NOT NULL`,
    ];

    for (const sql of migrations) {
      await this.db.execute(sql);
    }
  }

  /**
   * Reset the database (dev only)
   */
  async resetDatabase(): Promise<void> {
    if (!this.db) return;

    const tables = ['devices', 'reminders', 'tasks', 'lists', 'users'];
    
    for (const table of tables) {
      await this.db.execute(`DROP TABLE IF EXISTS ${table}`);
    }

    // Reset version
    this.setCurrentVersion(0);
    
    // Re-run migrations
    await this.runMigrations();
  }

  /**
   * Get database statistics
   */
  async getStats(): Promise<{
    users: number;
    lists: number;
    tasks: number;
    reminders: number;
    devices: number;
  }> {
    if (!this.db) throw new Error('Database not initialized');

    const stats = await Promise.all([
      this.db.execute('SELECT COUNT(*) as count FROM users'),
      this.db.execute('SELECT COUNT(*) as count FROM lists'),
      this.db.execute('SELECT COUNT(*) as count FROM tasks'),
      this.db.execute('SELECT COUNT(*) as count FROM reminders'),
      this.db.execute('SELECT COUNT(*) as count FROM devices'),
    ]);

    return {
      users: stats[0].rows._array[0]?.count ?? 0,
      lists: stats[1].rows._array[0]?.count ?? 0,
      tasks: stats[2].rows._array[0]?.count ?? 0,
      reminders: stats[3].rows._array[0]?.count ?? 0,
      devices: stats[4].rows._array[0]?.count ?? 0,
    };
  }
}

// Global database instance
export const databaseManager = new DatabaseManager();