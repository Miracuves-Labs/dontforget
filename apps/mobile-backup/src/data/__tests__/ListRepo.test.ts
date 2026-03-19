// Jest globals are available in test environment
declare const describe: any, it: any, expect: any, beforeEach: any;
import { setupTestDb, createTestList } from './testUtils';
import { ValidationError, NotFoundError } from '@dontforget/shared';

describe('ListRepo', () => {
  let testEnv: ReturnType<typeof setupTestDb>;

  beforeEach(async () => {
    testEnv = setupTestDb();
    await testEnv.dbManager.init();
    await testEnv.dbManager.resetDatabase();
  });

  describe('create', () => {
    it('should create a new list successfully', async () => {
      const listData = createTestList(testEnv.testUserId);
      
      const result = await testEnv.listRepo.create(listData);
      
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.name).toBe(listData.name);
        expect(result.data.userId).toBe(testEnv.testUserId);
        expect(result.data.sortOrder).toBe(0);
        expect(result.data.id).toBeDefined();
        expect(result.data.createdAt).toBeDefined();
        expect(result.data.updatedAt).toBeDefined();
      }
    });

    it('should auto-assign sort order', async () => {
      // Create first list
      const list1 = createTestList(testEnv.testUserId, { name: 'List 1' });
      const result1 = await testEnv.listRepo.create(list1);
      expect(result1.success).toBe(true);
      
      // Create second list
      const list2 = createTestList(testEnv.testUserId, { name: 'List 2' });
      const result2 = await testEnv.listRepo.create(list2);
      expect(result2.success).toBe(true);
      
      if (result1.success && result2.success) {
        expect(result1.data.sortOrder).toBe(0);
        expect(result2.data.sortOrder).toBe(1);
      }
    });

    it('should validate input data', async () => {
      const invalidData = createTestList(testEnv.testUserId, { name: '' });
      
      const result = await testEnv.listRepo.create(invalidData);
      
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toBeInstanceOf(ValidationError);
      }
    });
  });

  describe('update', () => {
    it('should update an existing list', async () => {
      // Create a list first
      const listData = createTestList(testEnv.testUserId);
      const createResult = await testEnv.listRepo.create(listData);
      expect(createResult.success).toBe(true);
      
      if (createResult.success) {
        const result = await testEnv.listRepo.update(createResult.data.id, {
          name: 'Updated List Name',
        });
        
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.name).toBe('Updated List Name');
          expect(result.data.updatedAt).not.toBe(createResult.data.updatedAt);
        }
      }
    });

    it('should return error for non-existent list', async () => {
      const fakeId = 'fake-id' as any;
      
      const result = await testEnv.listRepo.update(fakeId, { name: 'New Name' });
      
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toBeInstanceOf(NotFoundError);
      }
    });
  });

  describe('findById', () => {
    it('should find an existing list', async () => {
      const listData = createTestList(testEnv.testUserId);
      const createResult = await testEnv.listRepo.create(listData);
      expect(createResult.success).toBe(true);
      
      if (createResult.success) {
        const result = await testEnv.listRepo.findById(createResult.data.id);
        
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.id).toBe(createResult.data.id);
          expect(result.data.name).toBe(listData.name);
        }
      }
    });

    it('should return error for non-existent list', async () => {
      const fakeId = 'fake-id' as any;
      
      const result = await testEnv.listRepo.findById(fakeId);
      
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toBeInstanceOf(NotFoundError);
      }
    });
  });

  describe('findAll', () => {
    it('should return empty array for user with no lists', async () => {
      const result = await testEnv.listRepo.findAll(testEnv.testUserId);
      
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual([]);
      }
    });

    it('should return lists ordered by sortOrder', async () => {
      // Create lists in different order
      const list1 = createTestList(testEnv.testUserId, { name: 'List 1', sortOrder: 2 });
      const list2 = createTestList(testEnv.testUserId, { name: 'List 2', sortOrder: 0 });
      const list3 = createTestList(testEnv.testUserId, { name: 'List 3', sortOrder: 1 });
      
      await testEnv.listRepo.create(list1);
      await testEnv.listRepo.create(list2);
      await testEnv.listRepo.create(list3);
      
      const result = await testEnv.listRepo.findAll(testEnv.testUserId);
      
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toHaveLength(3);
        expect(result.data[0].name).toBe('List 2'); // sortOrder 0
        expect(result.data[1].name).toBe('List 3'); // sortOrder 1
        expect(result.data[2].name).toBe('List 1'); // sortOrder 2
      }
    });
  });

  describe('reorder', () => {
    it('should reorder lists successfully', async () => {
      // Create three lists
      const results = await Promise.all([
        testEnv.listRepo.create(createTestList(testEnv.testUserId, { name: 'List A' })),
        testEnv.listRepo.create(createTestList(testEnv.testUserId, { name: 'List B' })),
        testEnv.listRepo.create(createTestList(testEnv.testUserId, { name: 'List C' })),
      ]);
      
      const listIds = results.map(r => r.success ? r.data.id : '').filter(Boolean) as any[];
      
      // Reorder: C, A, B
      const reorderResult = await testEnv.listRepo.reorder(testEnv.testUserId, [
        listIds[2], // C
        listIds[0], // A
        listIds[1], // B
      ]);
      
      expect(reorderResult.success).toBe(true);
      
      // Check new order
      const findResult = await testEnv.listRepo.findAll(testEnv.testUserId);
      expect(findResult.success).toBe(true);
      
      if (findResult.success) {
        expect(findResult.data[0].name).toBe('List C');
        expect(findResult.data[1].name).toBe('List A');
        expect(findResult.data[2].name).toBe('List B');
      }
    });

    it('should validate list ownership', async () => {
      const result = await testEnv.listRepo.reorder(testEnv.testUserId, ['fake-id' as any]);
      
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toBeInstanceOf(ValidationError);
      }
    });
  });

  describe('delete', () => {
    it('should delete an existing list', async () => {
      const listData = createTestList(testEnv.testUserId);
      const createResult = await testEnv.listRepo.create(listData);
      expect(createResult.success).toBe(true);
      
      if (createResult.success) {
        const deleteResult = await testEnv.listRepo.delete(createResult.data.id);
        expect(deleteResult.success).toBe(true);
        
        // Verify list is deleted
        const findResult = await testEnv.listRepo.findById(createResult.data.id);
        expect(findResult.success).toBe(false);
      }
    });

    it('should return error for non-existent list', async () => {
      const result = await testEnv.listRepo.delete('fake-id' as any);
      
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toBeInstanceOf(NotFoundError);
      }
    });
  });

  describe('count', () => {
    it('should return correct count', async () => {
      // Initially zero
      let result = await testEnv.listRepo.count(testEnv.testUserId);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toBe(0);
      }
      
      // Create two lists
      await testEnv.listRepo.create(createTestList(testEnv.testUserId, { name: 'List 1' }));
      await testEnv.listRepo.create(createTestList(testEnv.testUserId, { name: 'List 2' }));
      
      result = await testEnv.listRepo.count(testEnv.testUserId);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toBe(2);
      }
    });
  });
});