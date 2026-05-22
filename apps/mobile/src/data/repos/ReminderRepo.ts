import {
  ReminderSchema,
  CreateReminderSchema,
  UpdateReminderSchema,
  generateULID,
  success,
  error,
  NotFoundError,
  ValidationError,
  DatabaseError,
} from '@dontforget/shared';
import type {
  Reminder,
  CreateReminder,
  UpdateReminder,
  ReminderType,
  Result,
  ULID,
  ISODateTime,
} from '@dontforget/shared';
import { now, computeNextFireTs, shouldFireNow, updateNextFireTs } from '@dontforget/shared';
import type { Database } from '../database';
import { databaseManager } from '../database';

export class ReminderRepo {
  private parseReminderRow(row: Record<string, unknown>): Reminder {
    return ReminderSchema.parse({
      ...row,
      repeatRule: row.repeatRule ?? undefined,
      geoLat: row.geoLat ?? undefined,
      geoLng: row.geoLng ?? undefined,
      radiusM: row.radiusM ?? undefined,
      lastFiredTs: row.lastFiredTs ?? undefined,
      shiftedByQuietHours:
        row.shiftedByQuietHours === null || row.shiftedByQuietHours === undefined
          ? undefined
          : Boolean(row.shiftedByQuietHours),
      lastShiftReason: row.lastShiftReason ?? undefined,
      notificationId: row.notificationId ?? undefined,
    });
  }

  private get db(): Database {
    return databaseManager.getDb();
  }

  /**
   * Create a new reminder
   */
  async create(data: CreateReminder, userTimezone: string = 'UTC'): Promise<Result<Reminder>> {
    try {
      // Validate input
      const validatedData = CreateReminderSchema.parse(data);

      // Generate ID and timestamps
      const id = generateULID();
      const timestamp = now();

      // Compute next fire time
      const nextFireTs = computeNextFireTs(
        validatedData.whenTs,
        validatedData.repeatRule,
        userTimezone
      );

      // Create reminder object
      const reminder: Reminder = {
        id,
        taskId: validatedData.taskId,
        type: validatedData.type,
        whenTs: validatedData.whenTs,
        repeatRule: validatedData.repeatRule,
        geoLat: validatedData.geoLat,
        geoLng: validatedData.geoLng,
        radiusM: validatedData.radiusM,
        lastFiredTs: validatedData.lastFiredTs,
        nextFireTs,
        createdAt: timestamp,
        updatedAt: timestamp,
      };

      // Validate complete object
      const validatedReminder = ReminderSchema.parse(reminder);

      // Insert into database (including new notification fields)
      await this.db.execute(
        `INSERT INTO reminders (id, taskId, type, whenTs, repeatRule, geoLat, geoLng, radiusM, lastFiredTs, nextFireTs, shiftedByQuietHours, lastShiftReason, notificationId, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          validatedReminder.id,
          validatedReminder.taskId,
          validatedReminder.type,
          validatedReminder.whenTs,
          validatedReminder.repeatRule ?? null,
          validatedReminder.geoLat ?? null,
          validatedReminder.geoLng ?? null,
          validatedReminder.radiusM ?? null,
          validatedReminder.lastFiredTs ?? null,
          validatedReminder.nextFireTs,
          (validatedReminder as any).shiftedByQuietHours ? 1 : null,
          (validatedReminder as any).lastShiftReason ?? null,
          (validatedReminder as any).notificationId ?? null,
          validatedReminder.createdAt,
          validatedReminder.updatedAt,
        ]
      );

      return success(validatedReminder);
    } catch (err) {
      if (err instanceof Error && err.name === 'ZodError') {
        return error(new ValidationError('Invalid reminder data', (err as any).errors));
      }
      return error(new DatabaseError('Failed to create reminder', err as Error));
    }
  }

  /**
   * Update an existing reminder
   */
  async update(id: ULID, data: UpdateReminder, userTimezone: string = 'UTC'): Promise<Result<Reminder>> {
    try {
      // Validate input
      const validatedData = UpdateReminderSchema.parse(data);

      // Check if reminder exists
      const existing = await this.findById(id);
      if (!existing.success) {
        return existing;
      }

      // Keep updatedAt monotonic even for same-tick updates in tests/runtime.
      const currentTimestamp = now();
      const updatedAt = currentTimestamp === existing.data.updatedAt
        ? (new Date(Date.parse(currentTimestamp) + 1).toISOString() as ISODateTime)
        : currentTimestamp;

      // Build update query dynamically
      const updates: string[] = [];
      const params: any[] = [];

      if (validatedData.type !== undefined) {
        updates.push('type = ?');
        params.push(validatedData.type);
      }
      if (validatedData.whenTs !== undefined) {
        updates.push('whenTs = ?');
        params.push(validatedData.whenTs);
        
        // Recompute nextFireTs when whenTs or repeatRule changes
        const newWhenTs = validatedData.whenTs;
        const newRepeatRule = validatedData.repeatRule !== undefined 
          ? validatedData.repeatRule 
          : existing.data.repeatRule;
        
        const nextFireTs = computeNextFireTs(newWhenTs, newRepeatRule, userTimezone);
        updates.push('nextFireTs = ?');
        params.push(nextFireTs);
      }
      if (validatedData.repeatRule !== undefined) {
        updates.push('repeatRule = ?');
        params.push(validatedData.repeatRule ?? null);
        
        // Recompute nextFireTs when repeatRule changes
        if (validatedData.whenTs === undefined) {
          const newWhenTs = existing.data.whenTs;
          const newRepeatRule = validatedData.repeatRule;
          
          const nextFireTs = computeNextFireTs(newWhenTs, newRepeatRule, userTimezone);
          updates.push('nextFireTs = ?');
          params.push(nextFireTs);
        }
      }
      if (validatedData.geoLat !== undefined) {
        updates.push('geoLat = ?');
        params.push(validatedData.geoLat ?? null);
      }
      if (validatedData.geoLng !== undefined) {
        updates.push('geoLng = ?');
        params.push(validatedData.geoLng ?? null);
      }
      if (validatedData.radiusM !== undefined) {
        updates.push('radiusM = ?');
        params.push(validatedData.radiusM ?? null);
      }
      if (validatedData.lastFiredTs !== undefined) {
        updates.push('lastFiredTs = ?');
        params.push(validatedData.lastFiredTs ?? null);
      }
      if (validatedData.nextFireTs !== undefined) {
        updates.push('nextFireTs = ?');
        params.push(validatedData.nextFireTs);
      }
      
      // Handle new notification fields (cast to any since types aren't updated yet)
      const dataAny = data as any;
      if (dataAny.shiftedByQuietHours !== undefined) {
        updates.push('shiftedByQuietHours = ?');
        params.push(dataAny.shiftedByQuietHours ? 1 : null);
      }
      if (dataAny.lastShiftReason !== undefined) {
        updates.push('lastShiftReason = ?');
        params.push(dataAny.lastShiftReason ?? null);
      }
      if (dataAny.notificationId !== undefined) {
        updates.push('notificationId = ?');
        params.push(dataAny.notificationId ?? null);
      }
      
      updates.push('updatedAt = ?');
      params.push(updatedAt);
      params.push(id);

      // Execute update
      await this.db.execute(
        `UPDATE reminders SET ${updates.join(', ')} WHERE id = ?`,
        params
      );

      // Return updated reminder
      return this.findById(id);
    } catch (err) {
      if (err instanceof Error && err.name === 'ZodError') {
        return error(new ValidationError('Invalid reminder data', (err as any).errors));
      }
      return error(new DatabaseError('Failed to update reminder', err as Error));
    }
  }

  /**
   * Find reminder by ID
   */
  async findById(id: ULID): Promise<Result<Reminder>> {
    try {
      const result = await this.db.execute(
        'SELECT * FROM reminders WHERE id = ?',
        [id]
      );

      if (result.rows._array.length === 0) {
        return error(new NotFoundError('Reminder', id));
      }

      const reminder = this.parseReminderRow(result.rows._array[0]);
      return success(reminder);
    } catch (err) {
      if (err instanceof Error && err.name === 'ZodError') {
        return error(new ValidationError('Invalid reminder data from database', (err as any).errors));
      }
      return error(new DatabaseError('Failed to find reminder', err as Error));
    }
  }

  /**
   * Find all reminders for a task
   */
  async findByTask(taskId: ULID): Promise<Result<Reminder[]>> {
    try {
      const result = await this.db.execute(
        'SELECT * FROM reminders WHERE taskId = ? ORDER BY nextFireTs ASC',
        [taskId]
      );

      const reminders = result.rows._array.map((row: any) => this.parseReminderRow(row));
      return success(reminders);
    } catch (err) {
      if (err instanceof Error && err.name === 'ZodError') {
        return error(new ValidationError('Invalid reminder data from database', (err as any).errors));
      }
      return error(new DatabaseError('Failed to find reminders by task', err as Error));
    }
  }

  /**
   * Find reminders by type
   */
  async findByType(type: ReminderType): Promise<Result<Reminder[]>> {
    try {
      const result = await this.db.execute(
        'SELECT * FROM reminders WHERE type = ? ORDER BY nextFireTs ASC',
        [type]
      );

      const reminders = result.rows._array.map((row: any) => this.parseReminderRow(row));
      return success(reminders);
    } catch (err) {
      if (err instanceof Error && err.name === 'ZodError') {
        return error(new ValidationError('Invalid reminder data from database', (err as any).errors));
      }
      return error(new DatabaseError('Failed to find reminders by type', err as Error));
    }
  }

  /**
   * Find all due reminders (nextFireTs <= now)
   */
  async findDue(userTimezone: string = 'UTC', currentTime?: ISODateTime): Promise<Result<Reminder[]>> {
    try {
      const checkTime = currentTime ?? now();
      
      const result = await this.db.execute(
        'SELECT * FROM reminders WHERE nextFireTs <= ? ORDER BY nextFireTs ASC',
        [checkTime]
      );

      const reminders = result.rows._array
        .map((row: any) => this.parseReminderRow(row))
        .filter((reminder: any) => shouldFireNow(reminder.nextFireTs, userTimezone, currentTime));

      return success(reminders);
    } catch (err) {
      if (err instanceof Error && err.name === 'ZodError') {
        return error(new ValidationError('Invalid reminder data from database', (err as any).errors));
      }
      return error(new DatabaseError('Failed to find due reminders', err as Error));
    }
  }

  /**
   * Find upcoming reminders (next N hours)
   */
  async findUpcoming(hours: number = 24, userTimezone: string = 'UTC'): Promise<Result<Reminder[]>> {
    try {
      const currentTime = now();
      // Use dayjs to add hours for proper timezone handling
      const endTime = require('dayjs')(currentTime).tz(userTimezone).add(hours, 'hour').toISOString();
      
      const result = await this.db.execute(
        'SELECT * FROM reminders WHERE nextFireTs BETWEEN ? AND ? ORDER BY nextFireTs ASC',
        [currentTime, endTime]
      );

      const reminders = result.rows._array.map((row: any) => this.parseReminderRow(row));
      return success(reminders);
    } catch (err) {
      if (err instanceof Error && err.name === 'ZodError') {
        return error(new ValidationError('Invalid reminder data from database', (err as any).errors));
      }
      return error(new DatabaseError('Failed to find upcoming reminders', err as Error));
    }
  }

  /**
   * Mark reminder as fired and update next fire time
   */
  async markFired(id: ULID, firedAt: ISODateTime, userTimezone: string = 'UTC'): Promise<Result<Reminder>> {
    try {
      const existing = await this.findById(id);
      if (!existing.success) {
        return existing;
      }

      const reminder = existing.data;
      const reminderNextFireTs = Date.parse(reminder.nextFireTs);
      const rescheduleFrom = Date.parse(firedAt) > reminderNextFireTs
        ? firedAt
        : (new Date(reminderNextFireTs + 1).toISOString() as ISODateTime);
      
      // Compute next fire time for recurring reminders
      const nextFireTs = updateNextFireTs(
        reminder.whenTs,
        reminder.repeatRule,
        userTimezone,
        rescheduleFrom
      );

      return this.update(id, {
        lastFiredTs: firedAt,
        nextFireTs,
      }, userTimezone);
    } catch (err) {
      return error(new DatabaseError('Failed to mark reminder as fired', err as Error));
    }
  }

  /**
   * Delete a reminder
   */
  async delete(id: ULID): Promise<Result<void>> {
    try {
      // Check if reminder exists
      const existing = await this.findById(id);
      if (!existing.success) {
        return existing as Result<void>;
      }

      // Delete the reminder
      await this.db.execute('DELETE FROM reminders WHERE id = ?', [id]);

      return success(undefined);
    } catch (err) {
      return error(new DatabaseError('Failed to delete reminder', err as Error));
    }
  }

  /**
   * Count reminders
   */
  async count(): Promise<Result<number>> {
    try {
      const result = await this.db.execute('SELECT COUNT(*) as count FROM reminders');

      const count = result.rows._array[0]?.count ?? 0;
      return success(count);
    } catch (err) {
      return error(new DatabaseError('Failed to count reminders', err as Error));
    }
  }

  /**
   * Count reminders by type
   */
  async countByType(type: ReminderType): Promise<Result<number>> {
    try {
      const result = await this.db.execute(
        'SELECT COUNT(*) as count FROM reminders WHERE type = ?',
        [type]
      );

      const count = result.rows._array[0]?.count ?? 0;
      return success(count);
    } catch (err) {
      return error(new DatabaseError('Failed to count reminders by type', err as Error));
    }
  }
}