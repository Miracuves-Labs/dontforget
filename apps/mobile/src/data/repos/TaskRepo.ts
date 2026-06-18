import {
  TaskSchema,
  CreateTaskSchema,
  UpdateTaskSchema,
  generateULID,
  success,
  error,
  NotFoundError,
  ValidationError,
  DatabaseError,
} from '@dontforget/shared';
import type {
  Task,
  CreateTask,
  UpdateTask,
  TaskStatus,
  Result,
  ULID,
} from '@dontforget/shared';
import { now } from '@dontforget/shared';
import type { Database } from '../database';
import { databaseManager } from '../database';

export class TaskRepo {
  private parseTaskRow(row: Record<string, unknown>): Task {
    return TaskSchema.parse({
      ...row,
      listId: row.listId ?? undefined,
      parentId: row.parentId ?? undefined,
      notes: row.notes ?? undefined,
      duration: row.duration ?? undefined,
      urls: row.urls ?? undefined,
      tagIds: row.tagIds ?? undefined,
    });
  }

  private get db(): Database {
    return databaseManager.getDb();
  }

  /**
   * Create a new task
   */
  async create(data: CreateTask): Promise<Result<Task>> {
    try {
      // Validate input
      const validatedData = CreateTaskSchema.parse(data);

      // Generate ID and timestamps
      const id = generateULID();
      const timestamp = now();

      // Create task object
      const task: Task = {
        id,
        userId: validatedData.userId,
        listId: validatedData.listId,
        title: validatedData.title,
        notes: validatedData.notes,
        status: validatedData.status ?? 'pending',
        priority: validatedData.priority ?? 1,
        sortOrder: validatedData.sortOrder ?? 0,
        createdAt: timestamp,
        updatedAt: timestamp,
      };

      // Validate complete object
      const validatedTask = TaskSchema.parse(task);

      // Insert into database
      await this.db.execute(
        `INSERT INTO tasks (id, userId, listId, title, notes, status, priority, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          validatedTask.id,
          validatedTask.userId,
          validatedTask.listId ?? null,
          validatedTask.title,
          validatedTask.notes ?? null,
          validatedTask.status,
          validatedTask.priority,
          validatedTask.createdAt,
          validatedTask.updatedAt,
        ]
      );

      return success(validatedTask);
    } catch (err) {
      if (err instanceof Error && err.name === 'ZodError') {
        return error(new ValidationError('Invalid task data', (err as any).errors));
      }
      return error(new DatabaseError('Failed to create task', err as Error));
    }
  }

  /**
   * Update an existing task
   */
  async update(id: ULID, data: UpdateTask): Promise<Result<Task>> {
    try {
      // Validate input
      const validatedData = UpdateTaskSchema.parse(data);

      // Check if task exists
      const existing = await this.findById(id);
      if (!existing.success) {
        return existing;
      }

      // Update timestamp
      const updatedAt = now();

      // Build update query dynamically
      const updates: string[] = [];
      const params: any[] = [];

      if (validatedData.listId !== undefined) {
        updates.push('listId = ?');
        params.push(validatedData.listId ?? null);
      }
      if (validatedData.title !== undefined) {
        updates.push('title = ?');
        params.push(validatedData.title);
      }
      if (validatedData.notes !== undefined) {
        updates.push('notes = ?');
        params.push(validatedData.notes ?? null);
      }
      if (validatedData.status !== undefined) {
        updates.push('status = ?');
        params.push(validatedData.status);
      }
      if (validatedData.priority !== undefined) {
        updates.push('priority = ?');
        params.push(validatedData.priority);
      }
      updates.push('updatedAt = ?');
      params.push(updatedAt);
      params.push(id);

      // Execute update
      await this.db.execute(
        `UPDATE tasks SET ${updates.join(', ')} WHERE id = ?`,
        params
      );

      // Return updated task
      return this.findById(id);
    } catch (err) {
      if (err instanceof Error && err.name === 'ZodError') {
        return error(new ValidationError('Invalid task data', (err as any).errors));
      }
      return error(new DatabaseError('Failed to update task', err as Error));
    }
  }

  /**
   * Find task by ID
   */
  async findById(id: ULID): Promise<Result<Task>> {
    try {
      const result = await this.db.execute(
        'SELECT * FROM tasks WHERE id = ?',
        [id]
      );

      if (result.rows._array.length === 0) {
        return error(new NotFoundError('Task', id));
      }

      const task = this.parseTaskRow(result.rows._array[0]);
      return success(task);
    } catch (err) {
      if (err instanceof Error && err.name === 'ZodError') {
        return error(new ValidationError('Invalid task data from database', (err as any).errors));
      }
      return error(new DatabaseError('Failed to find task', err as Error));
    }
  }

  /**
   * Find all tasks for a user
   */
  async findAll(userId: ULID): Promise<Result<Task[]>> {
    try {
      const result = await this.db.execute(
        'SELECT * FROM tasks WHERE userId = ? ORDER BY priority DESC, createdAt DESC',
        [userId]
      );

      const tasks = result.rows._array.map((row: any) => this.parseTaskRow(row));
      return success(tasks);
    } catch (err) {
      if (err instanceof Error && err.name === 'ZodError') {
        return error(new ValidationError('Invalid task data from database', (err as any).errors));
      }
      return error(new DatabaseError('Failed to find tasks', err as Error));
    }
  }

  /**
   * Find tasks by list ID
   */
  async findByList(listId: ULID): Promise<Result<Task[]>> {
    try {
      const result = await this.db.execute(
        'SELECT * FROM tasks WHERE listId = ? ORDER BY priority DESC, createdAt DESC',
        [listId]
      );

      const tasks = result.rows._array.map((row: any) => this.parseTaskRow(row));
      return success(tasks);
    } catch (err) {
      if (err instanceof Error && err.name === 'ZodError') {
        return error(new ValidationError('Invalid task data from database', (err as any).errors));
      }
      return error(new DatabaseError('Failed to find tasks by list', err as Error));
    }
  }

  /**
   * Find tasks by status
   */
  async findByStatus(userId: ULID, status: TaskStatus): Promise<Result<Task[]>> {
    try {
      const result = await this.db.execute(
        'SELECT * FROM tasks WHERE userId = ? AND status = ? ORDER BY priority DESC, createdAt DESC',
        [userId, status]
      );

      const tasks = result.rows._array.map((row: any) => this.parseTaskRow(row));
      return success(tasks);
    } catch (err) {
      if (err instanceof Error && err.name === 'ZodError') {
        return error(new ValidationError('Invalid task data from database', (err as any).errors));
      }
      return error(new DatabaseError('Failed to find tasks by status', err as Error));
    }
  }

  /**
   * Mark task as done
   */
  async markDone(id: ULID): Promise<Result<Task>> {
    return this.update(id, { status: 'done' });
  }

  /**
   * Mark task as snoozed
   */
  async markSnoozed(id: ULID): Promise<Result<Task>> {
    return this.update(id, { status: 'snoozed' });
  }

  /**
   * Mark task as pending
   */
  async markPending(id: ULID): Promise<Result<Task>> {
    return this.update(id, { status: 'pending' });
  }

  /**
   * Delete a task and its reminders
   */
  async delete(id: ULID): Promise<Result<void>> {
    try {
      // Check if task exists
      const existing = await this.findById(id);
      if (!existing.success) {
        return existing as Result<void>;
      }

      // Delete the task (reminders will be cascade deleted due to foreign key)
      await this.db.execute('DELETE FROM tasks WHERE id = ?', [id]);

      return success(undefined);
    } catch (err) {
      return error(new DatabaseError('Failed to delete task', err as Error));
    }
  }

  /**
   * Count tasks for a user
   */
  async count(userId: ULID): Promise<Result<number>> {
    try {
      const result = await this.db.execute(
        'SELECT COUNT(*) as count FROM tasks WHERE userId = ?',
        [userId]
      );

      const count = result.rows._array[0]?.count ?? 0;
      return success(count);
    } catch (err) {
      return error(new DatabaseError('Failed to count tasks', err as Error));
    }
  }

  /**
   * Count tasks by status
   */
  async countByStatus(userId: ULID, status: TaskStatus): Promise<Result<number>> {
    try {
      const result = await this.db.execute(
        'SELECT COUNT(*) as count FROM tasks WHERE userId = ? AND status = ?',
        [userId, status]
      );

      const count = result.rows._array[0]?.count ?? 0;
      return success(count);
    } catch (err) {
      return error(new DatabaseError('Failed to count tasks by status', err as Error));
    }
  }

  /**
   * Find tasks without a list (inbox tasks)
   */
  async findInbox(userId: ULID): Promise<Result<Task[]>> {
    try {
      const result = await this.db.execute(
        'SELECT * FROM tasks WHERE userId = ? AND listId IS NULL ORDER BY priority DESC, createdAt DESC',
        [userId]
      );

      const tasks = result.rows._array.map((row: any) => this.parseTaskRow(row));
      return success(tasks);
    } catch (err) {
      if (err instanceof Error && err.name === 'ZodError') {
        return error(new ValidationError('Invalid task data from database', (err as any).errors));
      }
      return error(new DatabaseError('Failed to find inbox tasks', err as Error));
    }
  }
}