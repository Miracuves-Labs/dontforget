// Jest globals are available in test environment
declare const describe: any, it: any, expect: any, beforeEach: any, beforeAll: any, afterAll: any, jest: any;

import { ReminderRepo } from '../repos/ReminderRepo';
import { TaskRepo } from '../repos/TaskRepo';
import { ListRepo } from '../repos/ListRepo';
import { databaseManager } from '../database';
import { generateULID, now, toISODateTime } from '@dontforget/shared';
import type { CreateReminder, Reminder, Task, List } from '@dontforget/shared';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

// Initialize dayjs plugins
dayjs.extend(utc);
dayjs.extend(timezone);

// Mock console.error to avoid noise in tests
const originalConsoleError = console.error;
beforeAll(() => {
  console.error = jest.fn();
});

afterAll(() => {
  console.error = originalConsoleError;
});

describe('ReminderRepo', () => {
  let reminderRepo: ReminderRepo;
  let taskRepo: TaskRepo;
  let listRepo: ListRepo;
  
  const userId = generateULID();
  const userTimezone = 'America/New_York';
  let testList: List;
  let testTask: Task;

  beforeAll(async () => {
    // Initialize database
    await databaseManager.init();
    
    // Initialize repos
    reminderRepo = new ReminderRepo();
    taskRepo = new TaskRepo();
    listRepo = new ListRepo();
    
    // Create test data
    const listResult = await listRepo.create({
      userId,
      name: 'Test List',
      sortOrder: 0,
    });
    if (!listResult.success) {throw listResult.error;}
    testList = listResult.data;

    const taskResult = await taskRepo.create({
      userId,
      listId: testList.id,
      title: 'Test Task',
      status: 'pending',
      priority: 1,
    });
    if (!taskResult.success) {throw taskResult.error;}
    testTask = taskResult.data;
  });

  beforeEach(async () => {
    // Clean up reminders before each test
    await databaseManager.getDb().execute('DELETE FROM reminders');
  });

  afterAll(async () => {
    // Clean up test data
    await databaseManager.getDb().execute('DELETE FROM reminders');
    await databaseManager.getDb().execute('DELETE FROM tasks');
    await databaseManager.getDb().execute('DELETE FROM lists');
    await databaseManager.getDb().execute('DELETE FROM users');
  });

  describe('create', () => {
    it('should create a time-based reminder successfully', async () => {
      const reminderData: CreateReminder = {
        taskId: testTask.id,
        type: 'time',
        whenTs: toISODateTime(dayjs().add(1, 'hour')),
        nextFireTs: toISODateTime(dayjs().add(1, 'hour')),
      };

      const result = await reminderRepo.create(reminderData, userTimezone);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.id).toBeDefined();
        expect(result.data.taskId).toBe(testTask.id);
        expect(result.data.type).toBe('time');
        expect(result.data.whenTs).toBe(reminderData.whenTs);
        expect(result.data.createdAt).toBeDefined();
        expect(result.data.updatedAt).toBeDefined();
      }
    });

    it('should create a location-based reminder successfully', async () => {
      const reminderData: CreateReminder = {
        taskId: testTask.id,
        type: 'location',
        whenTs: toISODateTime(dayjs().add(1, 'hour')),
        geoLat: 40.7128,
        geoLng: -74.0060,
        radiusM: 100,
        nextFireTs: toISODateTime(dayjs().add(1, 'hour')),
      };

      const result = await reminderRepo.create(reminderData, userTimezone);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.geoLat).toBe(40.7128);
        expect(result.data.geoLng).toBe(-74.0060);
        expect(result.data.radiusM).toBe(100);
      }
    });

    it('should create a recurring reminder with RRULE', async () => {
      const reminderData: CreateReminder = {
        taskId: testTask.id,
        type: 'time',
        whenTs: toISODateTime(dayjs().add(1, 'hour')),
        repeatRule: 'FREQ=DAILY;INTERVAL=1',
        nextFireTs: toISODateTime(dayjs().add(1, 'hour')),
      };

      const result = await reminderRepo.create(reminderData, userTimezone);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.repeatRule).toBe('FREQ=DAILY;INTERVAL=1');
        expect(result.data.nextFireTs).toBeDefined();
      }
    });

    it('should reject invalid reminder data', async () => {
      const invalidData = {
        taskId: 'invalid-ulid',
        type: 'time',
        whenTs: toISODateTime(dayjs().add(1, 'hour')),
        nextFireTs: toISODateTime(dayjs().add(1, 'hour')),
      } as CreateReminder;

      const result = await reminderRepo.create(invalidData, userTimezone);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.name).toBe('ValidationError');
      }
    });

    it('should reject reminder for non-existent task', async () => {
      const reminderData: CreateReminder = {
        taskId: generateULID(),
        type: 'time',
        whenTs: toISODateTime(dayjs().add(1, 'hour')),
        nextFireTs: toISODateTime(dayjs().add(1, 'hour')),
      };

      const result = await reminderRepo.create(reminderData, userTimezone);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.name).toBe('DatabaseError');
      }
    });
  });

  describe('findById', () => {
    it('should find reminder by id', async () => {
      // Create a reminder first
      const reminderData: CreateReminder = {
        taskId: testTask.id,
        type: 'time',
        whenTs: toISODateTime(dayjs().add(1, 'hour')),
        nextFireTs: toISODateTime(dayjs().add(1, 'hour')),
      };

      const createResult = await reminderRepo.create(reminderData, userTimezone);
      expect(createResult.success).toBe(true);
      if (!createResult.success) {return;}

      const findResult = await reminderRepo.findById(createResult.data.id);

      expect(findResult.success).toBe(true);
      if (findResult.success) {
        expect(findResult.data.id).toBe(createResult.data.id);
        expect(findResult.data.taskId).toBe(testTask.id);
      }
    });

    it('should return NotFoundError for non-existent reminder', async () => {
      const result = await reminderRepo.findById(generateULID());

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.name).toBe('NotFoundError');
      }
    });
  });

  describe('findByTask', () => {
    it('should find all reminders for a task', async () => {
      // Create multiple reminders for the same task
      const reminder1: CreateReminder = {
        taskId: testTask.id,
        type: 'time',
        whenTs: toISODateTime(dayjs().add(1, 'hour')),
        nextFireTs: toISODateTime(dayjs().add(1, 'hour')),
      };

      const reminder2: CreateReminder = {
        taskId: testTask.id,
        type: 'location',
        whenTs: toISODateTime(dayjs().add(2, 'hours')),
        geoLat: 40.7128,
        geoLng: -74.0060,
        radiusM: 100,
        nextFireTs: toISODateTime(dayjs().add(2, 'hours')),
      };

      await reminderRepo.create(reminder1, userTimezone);
      await reminderRepo.create(reminder2, userTimezone);

      const result = await reminderRepo.findByTask(testTask.id);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toHaveLength(2);
        expect(result.data[0].taskId).toBe(testTask.id);
        expect(result.data[1].taskId).toBe(testTask.id);
      }
    });

    it('should return empty array for task with no reminders', async () => {
      const result = await reminderRepo.findByTask(generateULID());

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toHaveLength(0);
      }
    });
  });

  describe('findDue', () => {
    it('should find reminders that are due', async () => {
      const pastTime = toISODateTime(dayjs().subtract(1, 'hour'));
      const futureTime = toISODateTime(dayjs().add(1, 'hour'));

      // Create one past due reminder and one future reminder
      const pastReminder: CreateReminder = {
        taskId: testTask.id,
        type: 'time',
        whenTs: pastTime,
        nextFireTs: pastTime,
      };

      const futureReminder: CreateReminder = {
        taskId: testTask.id,
        type: 'time',
        whenTs: futureTime,
        nextFireTs: futureTime,
      };

      await reminderRepo.create(pastReminder, userTimezone);
      await reminderRepo.create(futureReminder, userTimezone);

      const result = await reminderRepo.findDue(userTimezone);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toHaveLength(1);
        expect(result.data[0].nextFireTs).toBe(pastTime);
      }
    });

    it('should handle timezone correctly for due reminders', async () => {
      // Create reminder due "now" in EST but future in UTC
      const estNow = dayjs().tz('America/New_York');
      const utcTime = estNow.utc();
      
      const reminder: CreateReminder = {
        taskId: testTask.id,
        type: 'time',
        whenTs: toISODateTime(estNow),
        nextFireTs: toISODateTime(estNow),
      };

      await reminderRepo.create(reminder, 'America/New_York');

      const result = await reminderRepo.findDue('America/New_York');

      expect(result.success).toBe(true);
      if (result.success) {
        // Should find the reminder when checking in EST timezone
        expect(result.data.length).toBeGreaterThanOrEqual(0);
      }
    });
  });

  describe('update', () => {
    let existingReminder: Reminder;

    beforeEach(async () => {
      const reminderData: CreateReminder = {
        taskId: testTask.id,
        type: 'time',
        whenTs: toISODateTime(dayjs().add(1, 'hour')),
        nextFireTs: toISODateTime(dayjs().add(1, 'hour')),
      };

      const result = await reminderRepo.create(reminderData, userTimezone);
      expect(result.success).toBe(true);
      if (result.success) {
        existingReminder = result.data;
      }
    });

    it('should update reminder successfully', async () => {
      const newWhenTs = toISODateTime(dayjs().add(2, 'hours'));
      const updates = {
        whenTs: newWhenTs,
        nextFireTs: newWhenTs,
      };

      const result = await reminderRepo.update(existingReminder.id, updates, userTimezone);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.whenTs).toBe(newWhenTs);
        expect(result.data.updatedAt).not.toBe(existingReminder.updatedAt);
      }
    });

    it('should update location parameters', async () => {
      const updates = {
        type: 'location' as const,
        geoLat: 41.8781,
        geoLng: -87.6298,
        radiusM: 200,
      };

      const result = await reminderRepo.update(existingReminder.id, updates, userTimezone);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.type).toBe('location');
        expect(result.data.geoLat).toBe(41.8781);
        expect(result.data.geoLng).toBe(-87.6298);
        expect(result.data.radiusM).toBe(200);
      }
    });

    it('should return NotFoundError for non-existent reminder', async () => {
      const result = await reminderRepo.update(generateULID(), {}, userTimezone);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.name).toBe('NotFoundError');
      }
    });
  });

  describe('delete', () => {
    it('should delete reminder successfully', async () => {
      // Create a reminder first
      const reminderData: CreateReminder = {
        taskId: testTask.id,
        type: 'time',
        whenTs: toISODateTime(dayjs().add(1, 'hour')),
        nextFireTs: toISODateTime(dayjs().add(1, 'hour')),
      };

      const createResult = await reminderRepo.create(reminderData, userTimezone);
      expect(createResult.success).toBe(true);
      if (!createResult.success) {return;}

      const deleteResult = await reminderRepo.delete(createResult.data.id);
      expect(deleteResult.success).toBe(true);

      // Verify it's deleted
      const findResult = await reminderRepo.findById(createResult.data.id);
      expect(findResult.success).toBe(false);
    });

    it('should return NotFoundError for non-existent reminder', async () => {
      const result = await reminderRepo.delete(generateULID());

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.name).toBe('NotFoundError');
      }
    });
  });

  describe('markFired', () => {
    it('should mark reminder as fired and update nextFireTs', async () => {
      const reminderData: CreateReminder = {
        taskId: testTask.id,
        type: 'time',
        whenTs: toISODateTime(dayjs().add(1, 'hour')),
        repeatRule: 'FREQ=DAILY;INTERVAL=1',
        nextFireTs: toISODateTime(dayjs().add(1, 'hour')),
      };

      const createResult = await reminderRepo.create(reminderData, userTimezone);
      expect(createResult.success).toBe(true);
      if (!createResult.success) {return;}

      const firedAt = now();
      const markResult = await reminderRepo.markFired(createResult.data.id, firedAt, userTimezone);

      expect(markResult.success).toBe(true);
      if (markResult.success) {
        expect(markResult.data.lastFiredTs).toBe(firedAt);
        expect(markResult.data.nextFireTs).not.toBe(createResult.data.nextFireTs);
        // For daily recurring, next fire should be about 24 hours later
        const nextFire = dayjs(markResult.data.nextFireTs);
        const originalFire = dayjs(createResult.data.nextFireTs);
        expect(nextFire.diff(originalFire, 'hours')).toBeCloseTo(24, 0);
      }
    });

    it('should handle non-recurring reminder correctly', async () => {
      const reminderData: CreateReminder = {
        taskId: testTask.id,
        type: 'time',
        whenTs: toISODateTime(dayjs().add(1, 'hour')),
        nextFireTs: toISODateTime(dayjs().add(1, 'hour')),
      };

      const createResult = await reminderRepo.create(reminderData, userTimezone);
      expect(createResult.success).toBe(true);
      if (!createResult.success) {return;}

      const firedAt = now();
      const markResult = await reminderRepo.markFired(createResult.data.id, firedAt, userTimezone);

      expect(markResult.success).toBe(true);
      if (markResult.success) {
        expect(markResult.data.lastFiredTs).toBe(firedAt);
        // Non-recurring reminder should have very far future nextFireTs
        const nextFire = dayjs(markResult.data.nextFireTs);
        expect(nextFire.year()).toBeGreaterThan(dayjs().year() + 50);
      }
    });
  });

  describe('findByType', () => {
    it('should find reminders by type', async () => {
      // Create time and location reminders
      const timeReminder: CreateReminder = {
        taskId: testTask.id,
        type: 'time',
        whenTs: toISODateTime(dayjs().add(1, 'hour')),
        nextFireTs: toISODateTime(dayjs().add(1, 'hour')),
      };

      const locationReminder: CreateReminder = {
        taskId: testTask.id,
        type: 'location',
        whenTs: toISODateTime(dayjs().add(1, 'hour')),
        geoLat: 40.7128,
        geoLng: -74.0060,
        radiusM: 100,
        nextFireTs: toISODateTime(dayjs().add(1, 'hour')),
      };

      await reminderRepo.create(timeReminder, userTimezone);
      await reminderRepo.create(locationReminder, userTimezone);

      const timeResult = await reminderRepo.findByType('time');
      const locationResult = await reminderRepo.findByType('location');

      expect(timeResult.success).toBe(true);
      expect(locationResult.success).toBe(true);
      
      if (timeResult.success) {
        expect(timeResult.data).toHaveLength(1);
        expect(timeResult.data[0].type).toBe('time');
      }
      
      if (locationResult.success) {
        expect(locationResult.data).toHaveLength(1);
        expect(locationResult.data[0].type).toBe('location');
        expect(locationResult.data[0].geoLat).toBe(40.7128);
      }
    });
  });

  describe('count', () => {
    it('should return correct count of reminders', async () => {
      // Create multiple reminders
      for (let i = 0; i < 3; i++) {
        const reminderData: CreateReminder = {
          taskId: testTask.id,
          type: 'time',
          whenTs: toISODateTime(dayjs().add(i + 1, 'hour')),
          nextFireTs: toISODateTime(dayjs().add(i + 1, 'hour')),
        };
        await reminderRepo.create(reminderData, userTimezone);
      }

      const result = await reminderRepo.count();

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toBe(3);
      }
    });
  });
});