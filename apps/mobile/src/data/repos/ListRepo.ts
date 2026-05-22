import {
  ListSchema,
  CreateListSchema,
  UpdateListSchema,
  generateULID,
  success,
  error,
  NotFoundError,
  ValidationError,
  DatabaseError,
} from '@dontforget/shared';
import type {
  List,
  CreateList,
  UpdateList,
  Result,
  ULID,
} from '@dontforget/shared';
import { now } from '@dontforget/shared';
import type { Database } from '../database';
import { databaseManager } from '../database';

export class ListRepo {
  private parseListRow(row: Record<string, unknown>): List {
    return ListSchema.parse({
      ...row,
      description: row.description ?? undefined,
      color: row.color ?? undefined,
      emoji: row.emoji ?? undefined,
    });
  }

  private get db(): Database {
    return databaseManager.getDb();
  }

  /**
   * Create a new list
   */
  async create(data: CreateList): Promise<Result<List>> {
    try {
      const hasExplicitSortOrder = Object.prototype.hasOwnProperty.call(
        data,
        'sortOrder',
      );

      // Validate input
      const validatedData = CreateListSchema.parse(data);

      // Generate ID and timestamps
      const id = generateULID();
      const timestamp = now();

      // Get next sort order
      const sortOrderResult = await this.db.execute(
        'SELECT COALESCE(MAX(sortOrder), -1) + 1 as nextOrder FROM lists WHERE userId = ?',
        [validatedData.userId]
      );
      const sortOrder = sortOrderResult.rows._array[0]?.nextOrder ?? 0;

      // Create list object
      const list: List = {
        id,
        userId: validatedData.userId,
        name: validatedData.name,
        sortOrder: hasExplicitSortOrder ? validatedData.sortOrder : sortOrder,
        createdAt: timestamp,
        updatedAt: timestamp,
      };

      // Validate complete object
      const validatedList = ListSchema.parse(list);

      // Insert into database
      await this.db.execute(
        `INSERT INTO lists (id, userId, name, sortOrder, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          validatedList.id,
          validatedList.userId,
          validatedList.name,
          validatedList.sortOrder,
          validatedList.createdAt,
          validatedList.updatedAt,
        ]
      );

      return success(validatedList);
    } catch (err) {
      if (err instanceof Error && err.message.includes('UNIQUE constraint failed')) {
        return error(new ValidationError('A list with this name already exists'));
      }
      if (err instanceof Error && err.name === 'ZodError') {
        return error(new ValidationError('Invalid list data', (err as any).errors));
      }
      return error(new DatabaseError('Failed to create list', err as Error));
    }
  }

  /**
   * Update an existing list
   */
  async update(id: ULID, data: UpdateList): Promise<Result<List>> {
    try {
      // Validate input
      const validatedData = UpdateListSchema.parse(data);

      // Check if list exists
      const existing = await this.findById(id);
      if (!existing.success) {
        return existing;
      }

      // Keep updatedAt monotonic even for same-tick updates in tests/runtime.
      const currentTimestamp = now();
      const updatedAt = currentTimestamp === existing.data.updatedAt
        ? new Date(Date.parse(currentTimestamp) + 1).toISOString()
        : currentTimestamp;

      // Build update query dynamically
      const updates: string[] = [];
      const params: any[] = [];

      if (validatedData.name !== undefined) {
        updates.push('name = ?');
        params.push(validatedData.name);
      }
      if (validatedData.sortOrder !== undefined) {
        updates.push('sortOrder = ?');
        params.push(validatedData.sortOrder);
      }
      updates.push('updatedAt = ?');
      params.push(updatedAt);
      params.push(id);

      // Execute update
      await this.db.execute(
        `UPDATE lists SET ${updates.join(', ')} WHERE id = ?`,
        params
      );

      // Return updated list
      return this.findById(id);
    } catch (err) {
      if (err instanceof Error && err.message.includes('UNIQUE constraint failed')) {
        return error(new ValidationError('A list with this name already exists'));
      }
      if (err instanceof Error && err.name === 'ZodError') {
        return error(new ValidationError('Invalid list data', (err as any).errors));
      }
      return error(new DatabaseError('Failed to update list', err as Error));
    }
  }

  /**
   * Find list by ID
   */
  async findById(id: ULID): Promise<Result<List>> {
    try {
      const result = await this.db.execute(
        'SELECT * FROM lists WHERE id = ?',
        [id]
      );

      if (result.rows._array.length === 0) {
        return error(new NotFoundError('List', id));
      }

      const list = this.parseListRow(result.rows._array[0]);
      return success(list);
    } catch (err) {
      if (err instanceof Error && err.name === 'ZodError') {
        return error(new ValidationError('Invalid list data from database', (err as any).errors));
      }
      return error(new DatabaseError('Failed to find list', err as Error));
    }
  }

  /**
   * Find all lists for a user, ordered by sortOrder
   */
  async findAll(userId: ULID): Promise<Result<List[]>> {
    try {
      const result = await this.db.execute(
        'SELECT * FROM lists WHERE userId = ? ORDER BY sortOrder ASC',
        [userId]
      );

      const lists = result.rows._array.map((row: any) => this.parseListRow(row));
      return success(lists);
    } catch (err) {
      if (err instanceof Error && err.name === 'ZodError') {
        return error(new ValidationError('Invalid list data from database', (err as any).errors));
      }
      return error(new DatabaseError('Failed to find lists', err as Error));
    }
  }

  /**
   * Reorder lists for a user
   */
  async reorder(userId: ULID, listIds: ULID[]): Promise<Result<void>> {
    try {
      // Verify all lists belong to the user
      const existingLists = await this.findAll(userId);
      if (!existingLists.success) {
        return existingLists as Result<void>;
      }

      const existingIds = new Set(existingLists.data.map(list => list.id));
      const providedIds = new Set(listIds);

      if (existingIds.size !== providedIds.size || 
          [...existingIds].some(id => !providedIds.has(id))) {
        return error(new ValidationError('List IDs do not match existing lists'));
      }

      // Update sort orders
      for (let i = 0; i < listIds.length; i++) {
        await this.db.execute(
          'UPDATE lists SET sortOrder = ?, updatedAt = ? WHERE id = ? AND userId = ?',
          [i, now(), listIds[i], userId]
        );
      }

      return success(undefined);
    } catch (err) {
      return error(new DatabaseError('Failed to reorder lists', err as Error));
    }
  }

  /**
   * Delete a list and all its tasks
   */
  async delete(id: ULID): Promise<Result<void>> {
    try {
      // Check if list exists
      const existing = await this.findById(id);
      if (!existing.success) {
        return existing as Result<void>;
      }

      // Delete the list (tasks will be cascade deleted due to foreign key)
      await this.db.execute('DELETE FROM lists WHERE id = ?', [id]);

      return success(undefined);
    } catch (err) {
      return error(new DatabaseError('Failed to delete list', err as Error));
    }
  }

  /**
   * Count lists for a user
   */
  async count(userId: ULID): Promise<Result<number>> {
    try {
      const result = await this.db.execute(
        'SELECT COUNT(*) as count FROM lists WHERE userId = ?',
        [userId]
      );

      const count = result.rows._array[0]?.count ?? 0;
      return success(count);
    } catch (err) {
      return error(new DatabaseError('Failed to count lists', err as Error));
    }
  }
}