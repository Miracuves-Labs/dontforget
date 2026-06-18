// Jest globals are available in test environment
declare const describe: any, it: any, expect: any, beforeEach: any;
import { setupTestDb, createTestTask, createTestReminder } from './testUtils';
import { ValidationError, NotFoundError } from '@dontforget/shared';

describe('TaskRepo', () => {
  let testEnv: ReturnType<typeof setupTestDb>;

  beforeEach(async () => {
    testEnv = setupTestDb();
    await testEnv.dbManager.init();
    await testEnv.dbManager.resetDatabase();
  });

  describe('create', () => {
    it('should create a new task successfully', async () => {
      const taskData = createTestTask(testEnv.testUserId);
      
      const result = await testEnv.taskRepo.create(taskData);
      
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.title).toBe(taskData.title);
        expect(result.data.userId).toBe(testEnv.testUserId);
        expect(result.data.status).toBe('pending');
        expect(result.data.priority).toBe(1);
        expect(result.data.id).toBeDefined();
        expect(result.data.createdAt).toBeDefined();
        expect(result.data.updatedAt).toBeDefined();
      }
    });

    it('should create task with custom values', async () => {
      const taskData = createTestTask(testEnv.testUserId, {
        title: 'Custom Task',
        notes: 'Some notes',
        status: 'done',
        priority: 2,
      });
      
      const result = await testEnv.taskRepo.create(taskData);
      
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.title).toBe('Custom Task');
        expect(result.data.notes).toBe('Some notes');
        expect(result.data.status).toBe('done');
        expect(result.data.priority).toBe(2);
      }
    });

    it('should validate input data', async () => {
      const invalidData = createTestTask(testEnv.testUserId, { title: '' });
      
      const result = await testEnv.taskRepo.create(invalidData);
      
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toBeInstanceOf(ValidationError);
      }
    });
  });

  describe('update', () => {
    it('should update an existing task', async () => {
      const taskData = createTestTask(testEnv.testUserId);
      const createResult = await testEnv.taskRepo.create(taskData);
      expect(createResult.success).toBe(true);

      if (createResult.success) {
        // Bump the clock past the create timestamp so the updatedAt
        // comparison is deterministic even when now() has millisecond
        // resolution and both calls land in the same tick.
        await new Promise((resolve) => setTimeout(resolve, 2));

        const result = await testEnv.taskRepo.update(createResult.data.id, {
          title: 'Updated Task Title',
          priority: 2,
        });

        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.title).toBe('Updated Task Title');
          expect(result.data.priority).toBe(2);
          expect(result.data.updatedAt).not.toBe(createResult.data.updatedAt);
        }
      }
    });

    it('should return error for non-existent task', async () => {
      const fakeId = 'fake-id' as any;

      const result = await testEnv.taskRepo.update(fakeId, { title: 'New Title' });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toBeInstanceOf(NotFoundError);
      }
    });
  });

  describe('findById', () => {
    it('should find an existing task', async () => {
      const taskData = createTestTask(testEnv.testUserId);
      const createResult = await testEnv.taskRepo.create(taskData);
      expect(createResult.success).toBe(true);
      
      if (createResult.success) {
        const result = await testEnv.taskRepo.findById(createResult.data.id);
        
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.id).toBe(createResult.data.id);
          expect(result.data.title).toBe(taskData.title);
        }
      }
    });

    it('should return error for non-existent task', async () => {
      const fakeId = 'fake-id' as any;
      
      const result = await testEnv.taskRepo.findById(fakeId);
      
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toBeInstanceOf(NotFoundError);
      }
    });
  });

  describe('findByStatus', () => {
    it('should find tasks by status', async () => {
      // Create tasks with different statuses
      await testEnv.taskRepo.create(createTestTask(testEnv.testUserId, { title: 'Pending Task', status: 'pending' }));
      await testEnv.taskRepo.create(createTestTask(testEnv.testUserId, { title: 'Done Task', status: 'done' }));
      await testEnv.taskRepo.create(createTestTask(testEnv.testUserId, { title: 'Snoozed Task', status: 'snoozed' }));
      
      const pendingResult = await testEnv.taskRepo.findByStatus(testEnv.testUserId, 'pending');
      expect(pendingResult.success).toBe(true);
      if (pendingResult.success) {
        expect(pendingResult.data).toHaveLength(1);
        expect(pendingResult.data[0].title).toBe('Pending Task');
      }
      
      const doneResult = await testEnv.taskRepo.findByStatus(testEnv.testUserId, 'done');
      expect(doneResult.success).toBe(true);
      if (doneResult.success) {
        expect(doneResult.data).toHaveLength(1);
        expect(doneResult.data[0].title).toBe('Done Task');
      }
    });
  });

  describe('markDone', () => {
    it('should mark a task as done', async () => {
      const taskData = createTestTask(testEnv.testUserId, { status: 'pending' });
      const createResult = await testEnv.taskRepo.create(taskData);
      expect(createResult.success).toBe(true);
      
      if (createResult.success) {
        const result = await testEnv.taskRepo.markDone(createResult.data.id);
        
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.status).toBe('done');
        }
      }
    });
  });

  describe('markSnoozed', () => {
    it('should mark a task as snoozed', async () => {
      const taskData = createTestTask(testEnv.testUserId, { status: 'pending' });
      const createResult = await testEnv.taskRepo.create(taskData);
      expect(createResult.success).toBe(true);
      
      if (createResult.success) {
        const result = await testEnv.taskRepo.markSnoozed(createResult.data.id);
        
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.status).toBe('snoozed');
        }
      }
    });
  });

  describe('delete', () => {
    it('should delete an existing task', async () => {
      const taskData = createTestTask(testEnv.testUserId);
      const createResult = await testEnv.taskRepo.create(taskData);
      expect(createResult.success).toBe(true);
      
      if (createResult.success) {
        const deleteResult = await testEnv.taskRepo.delete(createResult.data.id);
        expect(deleteResult.success).toBe(true);
        
        // Verify task is deleted
        const findResult = await testEnv.taskRepo.findById(createResult.data.id);
        expect(findResult.success).toBe(false);
      }
    });

    it('should cascade delete reminders when task is deleted', async () => {
      // Create a task
      const taskData = createTestTask(testEnv.testUserId);
      const taskResult = await testEnv.taskRepo.create(taskData);
      expect(taskResult.success).toBe(true);
      
      if (taskResult.success) {
        // Create reminders for the task
        const reminderData1 = createTestReminder(taskResult.data.id);
        const reminderData2 = createTestReminder(taskResult.data.id, { type: 'location' });
        
        const reminder1Result = await testEnv.reminderRepo.create(reminderData1);
        const reminder2Result = await testEnv.reminderRepo.create(reminderData2);
        expect(reminder1Result.success).toBe(true);
        expect(reminder2Result.success).toBe(true);
        
        // Delete the task
        const deleteResult = await testEnv.taskRepo.delete(taskResult.data.id);
        expect(deleteResult.success).toBe(true);
        
        // Verify reminders are also deleted
        if (reminder1Result.success && reminder2Result.success) {
          const findReminder1 = await testEnv.reminderRepo.findById(reminder1Result.data.id);
          const findReminder2 = await testEnv.reminderRepo.findById(reminder2Result.data.id);
          
          expect(findReminder1.success).toBe(false);
          expect(findReminder2.success).toBe(false);
        }
      }
    });

    it('should return error for non-existent task', async () => {
      const result = await testEnv.taskRepo.delete('fake-id' as any);
      
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toBeInstanceOf(NotFoundError);
      }
    });
  });

  describe('count', () => {
    it('should return correct count', async () => {
      // Initially zero
      let result = await testEnv.taskRepo.count(testEnv.testUserId);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toBe(0);
      }
      
      // Create two tasks
      await testEnv.taskRepo.create(createTestTask(testEnv.testUserId, { title: 'Task 1' }));
      await testEnv.taskRepo.create(createTestTask(testEnv.testUserId, { title: 'Task 2' }));
      
      result = await testEnv.taskRepo.count(testEnv.testUserId);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toBe(2);
      }
    });
  });

  describe('countByStatus', () => {
    it('should return correct count by status', async () => {
      // Create tasks with different statuses
      await testEnv.taskRepo.create(createTestTask(testEnv.testUserId, { title: 'Task 1', status: 'pending' }));
      await testEnv.taskRepo.create(createTestTask(testEnv.testUserId, { title: 'Task 2', status: 'pending' }));
      await testEnv.taskRepo.create(createTestTask(testEnv.testUserId, { title: 'Task 3', status: 'done' }));
      
      const pendingResult = await testEnv.taskRepo.countByStatus(testEnv.testUserId, 'pending');
      expect(pendingResult.success).toBe(true);
      if (pendingResult.success) {
        expect(pendingResult.data).toBe(2);
      }
      
      const doneResult = await testEnv.taskRepo.countByStatus(testEnv.testUserId, 'done');
      expect(doneResult.success).toBe(true);
      if (doneResult.success) {
        expect(doneResult.data).toBe(1);
      }
      
      const snoozedResult = await testEnv.taskRepo.countByStatus(testEnv.testUserId, 'snoozed');
      expect(snoozedResult.success).toBe(true);
      if (snoozedResult.success) {
        expect(snoozedResult.data).toBe(0);
      }
    });
  });

  describe('findInbox', () => {
    it('should find tasks without a list', async () => {
      // Create tasks, some with list, some without
      await testEnv.taskRepo.create(createTestTask(testEnv.testUserId, { title: 'Inbox Task 1', listId: undefined }));
      await testEnv.taskRepo.create(createTestTask(testEnv.testUserId, { title: 'Inbox Task 2', listId: undefined }));
      await testEnv.taskRepo.create(createTestTask(testEnv.testUserId, { title: 'List Task', listId: 'some-list-id' as any }));
      
      const result = await testEnv.taskRepo.findInbox(testEnv.testUserId);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toHaveLength(2);
        expect(result.data.every(task => task.listId === undefined)).toBe(true);
      }
    });
  });
});