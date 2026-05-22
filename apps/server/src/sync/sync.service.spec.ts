import { SyncService } from './sync.service';

describe('SyncService', () => {
  const prisma = {
    device: { upsert: jest.fn() },
    list: { findUnique: jest.fn(), upsert: jest.fn(), findMany: jest.fn() },
    task: { findUnique: jest.fn(), upsert: jest.fn(), findMany: jest.fn() },
    reminder: { findUnique: jest.fn(), upsert: jest.fn(), findMany: jest.fn() },
  };

  let service: SyncService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SyncService(prisma as never);
  });

  test('pushSync records conflict when server list is newer', async () => {
    prisma.device.upsert.mockResolvedValue({});
    prisma.list.findUnique.mockResolvedValue({
      id: 'list_1',
      userId: 'user_1',
      updatedAt: new Date('2026-03-08T12:00:00.000Z'),
    });

    const result = await service.pushSync('user_1', {
      deviceId: 'device_1',
      lists: [
        {
          id: 'list_1',
          name: 'Inbox',
          createdAt: '2026-03-07T10:00:00.000Z',
          updatedAt: '2026-03-07T11:00:00.000Z',
          isDeleted: false,
        },
      ],
      tasks: [],
      reminders: [],
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data?.conflicts).toHaveLength(1);
      expect(result.data?.conflicts[0]).toEqual(
        expect.objectContaining({ type: 'list', id: 'list_1' }),
      );
    }
  });

  test('pushSync upserts records when server is not newer', async () => {
    prisma.device.upsert.mockResolvedValue({});
    prisma.list.findUnique.mockResolvedValue(null);
    prisma.task.findUnique.mockResolvedValue(null);
    prisma.reminder.findUnique.mockResolvedValue(null);
    prisma.list.upsert.mockResolvedValue({});
    prisma.task.upsert.mockResolvedValue({});
    prisma.reminder.upsert.mockResolvedValue({});

    const result = await service.pushSync('user_1', {
      deviceId: 'device_1',
      lists: [
        {
          id: 'list_1',
          name: 'Inbox',
          createdAt: '2026-03-07T10:00:00.000Z',
          updatedAt: '2026-03-07T11:00:00.000Z',
          isDeleted: false,
        },
      ],
      tasks: [
        {
          id: 'task_1',
          listId: 'list_1',
          content: 'Pay rent',
          completed: false,
          createdAt: '2026-03-07T10:00:00.000Z',
          updatedAt: '2026-03-07T11:00:00.000Z',
          isDeleted: false,
        },
      ],
      reminders: [
        {
          id: 'rem_1',
          taskId: 'task_1',
          isActive: true,
          createdAt: '2026-03-07T10:00:00.000Z',
          updatedAt: '2026-03-07T11:00:00.000Z',
          isDeleted: false,
        },
      ],
    } as never);

    expect(result.success).toBe(true);
    expect(prisma.list.upsert).toHaveBeenCalled();
    expect(prisma.task.upsert).toHaveBeenCalled();
    expect(prisma.reminder.upsert).toHaveBeenCalled();
  });

  test('pullSync returns lists, tasks, reminders and sync timestamp', async () => {
    prisma.list.findMany.mockResolvedValue([{ id: 'list_1' }]);
    prisma.task.findMany.mockResolvedValue([{ id: 'task_1' }]);
    prisma.reminder.findMany.mockResolvedValue([{ id: 'rem_1' }]);

    const result = await service.pullSync('user_1');

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data?.lists).toEqual([{ id: 'list_1' }]);
      expect(result.data?.tasks).toEqual([{ id: 'task_1' }]);
      expect(result.data?.reminders).toEqual([{ id: 'rem_1' }]);
      expect(result.data?.lastSyncAt).toBeDefined();
    }
  });
});
