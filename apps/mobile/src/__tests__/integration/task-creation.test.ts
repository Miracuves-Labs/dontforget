import { TaskCreationService } from '../../services/TaskCreationService';

describe('task-creation integration', () => {
  const userId = '01HUSERID000000000000000001';

  const taskRepo = {
    create: jest.fn(),
  };

  const reminderRepo = {
    create: jest.fn(),
  };

  const listRepo = {
    findById: jest.fn(),
    findAll: jest.fn(),
    create: jest.fn(),
  };

  const schedulingEngine = {
    recalculateAll: jest.fn(),
  };

  const notificationSchedulingService = {
    onReminderCreated: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();

    listRepo.findById.mockResolvedValue({
      success: false,
      error: new Error('not found'),
    });
    listRepo.findAll.mockResolvedValue({
      success: true,
      data: [{ id: 'list_1', userId, name: 'Inbox' }],
    });

    taskRepo.create.mockResolvedValue({
      success: true,
      data: {
        id: 'task_1',
        listId: 'list_1',
        userId,
        title: 'Call mom',
        status: 'pending',
        priority: 1,
      },
    });

    reminderRepo.create.mockResolvedValue({
      success: true,
      data: {
        id: 'rem_1',
        taskId: 'task_1',
        type: 'time',
        whenTs: '2026-03-08T15:00:00.000Z',
        nextFireTs: '2026-03-08T15:00:00.000Z',
      },
    });

    schedulingEngine.recalculateAll.mockResolvedValue({
      processed: 1,
      updated: 1,
      errors: [],
    });
    notificationSchedulingService.onReminderCreated.mockResolvedValue(
      undefined,
    );
  });

  test('creates task + reminder from natural language in two-tap path', async () => {
    const service = new TaskCreationService(
      taskRepo as never,
      reminderRepo as never,
      listRepo as never,
      schedulingEngine as never,
      notificationSchedulingService as never,
    );

    const result = await service.createFromNaturalLanguage(
      'Call mom tomorrow at 3pm',
      {
        timezone: 'America/New_York',
        userId: userId as never,
      },
    );

    expect(result.success).toBe(true);
    expect(taskRepo.create).toHaveBeenCalled();
    expect(reminderRepo.create).toHaveBeenCalled();
    expect(notificationSchedulingService.onReminderCreated).toHaveBeenCalled();
  });

  test('creates only task when input has no reminder time', async () => {
    const service = new TaskCreationService(
      taskRepo as never,
      reminderRepo as never,
      listRepo as never,
      schedulingEngine as never,
      notificationSchedulingService as never,
    );

    const result = await service.createFromNaturalLanguage('Buy groceries', {
      timezone: 'UTC',
      userId: userId as never,
    });

    expect(result.success).toBe(true);
    expect(reminderRepo.create).not.toHaveBeenCalled();
  });

  test('creates default list when user has no existing lists', async () => {
    listRepo.findAll.mockResolvedValue({ success: true, data: [] });
    listRepo.create.mockResolvedValue({
      success: true,
      data: { id: 'list_new', userId, name: 'Tasks' },
    });

    const service = new TaskCreationService(
      taskRepo as never,
      reminderRepo as never,
      listRepo as never,
      schedulingEngine as never,
      notificationSchedulingService as never,
    );

    const result = await service.createFromNaturalLanguage(
      'Review notes tomorrow at 8am',
      {
        timezone: 'UTC',
        userId: userId as never,
      },
    );

    expect(result.success).toBe(true);
    expect(listRepo.create).toHaveBeenCalledWith({
      userId,
      name: 'Tasks',
      sortOrder: 0,
    });
  });

  test('previewCreation returns parsed task and recurring reminder preview', async () => {
    const service = new TaskCreationService(
      taskRepo as never,
      reminderRepo as never,
      listRepo as never,
      schedulingEngine as never,
      notificationSchedulingService as never,
    );

    const preview = await service.previewCreation(
      'Take medication every day at 8am',
      'UTC',
    );

    expect(preview.success).toBe(true);
        if (preview.success && preview.preview?.reminder) {
          expect(preview.preview.task.title.length).toBeGreaterThan(0);
          expect(preview.preview.reminder.repeatRule).toBeDefined();
          expect(preview.preview.reminder.nextOccurrences.length).toBeGreaterThan(0);
          expect(preview.preview.task.confidenceScore).toBeGreaterThanOrEqual(0);
          expect(preview.preview.task.confidenceFlags).toBeDefined();
          expect(preview.preview.reminder.confidenceScore).toBeGreaterThanOrEqual(0);
          expect(preview.preview.reminder.confidenceFlags).toBeDefined();
        }
  });
});
