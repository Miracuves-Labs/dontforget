import {
  NotificationActionHandler,
  initializeNotificationActions,
} from '../NotificationActionHandler';
import { notificationService } from '../NotificationService';
import { SnoozeUtilities } from '../SnoozeUtilities';

const mockTaskRepo = {
  findById: jest.fn(),
  update: jest.fn(),
};

const mockReminderRepo = {
  findById: jest.fn(),
  update: jest.fn(),
};

const mockSchedulingEngine = {
  calculateNextFireTs: jest.fn(),
};

jest.mock('../../data/repos/TaskRepo', () => ({
  TaskRepo: jest.fn(() => mockTaskRepo),
}));

jest.mock('../../data/repos/ReminderRepo', () => ({
  ReminderRepo: jest.fn(() => mockReminderRepo),
}));

jest.mock('../SchedulingEngine', () => ({
  SchedulingEngine: jest.fn(() => mockSchedulingEngine),
}));

jest.mock('../SnoozeUtilities', () => {
  return {
    SnoozeUtilities: class MockSnoozeUtilities {
      static calculateSnoozeTime = jest.fn();
    },
  };
});

jest.mock('../NotificationService', () => ({
  NOTIFICATION_ACTIONS: {
    DONE: 'DONE',
    SNOOZE_15M: 'SNOOZE_15M',
    LATER_TODAY: 'LATER_TODAY',
    TOMORROW_9AM: 'TOMORROW_9AM',
  },
  notificationService: {
    cancel: jest.fn(),
    scheduleLocal: jest.fn(),
    setBackgroundActionHandler: jest.fn(),
  },
}));

jest.mock('../../data/SettingsStore', () => ({
  settingsStore: {
    getTimezone: jest.fn(() => 'UTC'),
  },
}));

describe('NotificationActionHandler', () => {
  let handler: NotificationActionHandler;
  const mockCalculateSnoozeTime = jest.mocked(SnoozeUtilities.calculateSnoozeTime);
  const mockNotificationService = notificationService as jest.Mocked<typeof notificationService>;

  beforeEach(() => {
    jest.clearAllMocks();
    handler = new NotificationActionHandler();

    mockReminderRepo.findById.mockResolvedValue({
      success: true,
      data: {
        id: 'rem_1',
        taskId: 'task_1',
        repeatRule: undefined,
        notificationId: 'notif_1',
      },
    });

    mockTaskRepo.findById.mockResolvedValue({
      success: true,
      data: { id: 'task_1', title: 'Pay rent' },
    });

    mockTaskRepo.update.mockResolvedValue({
      success: true,
      data: { id: 'task_1', title: 'Pay rent', status: 'done' },
    });

    mockReminderRepo.update.mockResolvedValue({
      success: true,
      data: {
        id: 'rem_1',
        taskId: 'task_1',
        nextFireTs: '2026-03-07T12:15:00.000Z',
      },
    });

    mockNotificationService.scheduleLocal.mockResolvedValue({
      success: true,
      data: 'notif_2',
    });
    mockSchedulingEngine.calculateNextFireTs.mockReturnValue(
      '2026-03-08T09:00:00.000Z',
    );
    mockCalculateSnoozeTime.mockReturnValue('2026-03-07T12:15:00.000Z');
  });

  test('marks task done and clears one-time reminder on DONE action', async () => {
    const result = await handler.handleAction(
      'DONE' as never,
      'rem_1' as never,
    );

    expect(result.success).toBe(true);
    expect(mockTaskRepo.update).toHaveBeenCalledWith('task_1', {
      status: 'done',
    });
    expect(mockNotificationService.cancel).toHaveBeenCalledWith('notif_1');
    expect(mockReminderRepo.update).toHaveBeenCalledWith(
      'rem_1',
      expect.objectContaining({ nextFireTs: null }),
    );
  });

  test('recomputes next fire and schedules notification for recurring reminders', async () => {
    mockReminderRepo.findById.mockResolvedValueOnce({
      success: true,
      data: {
        id: 'rem_1',
        taskId: 'task_1',
        repeatRule: 'FREQ=DAILY',
        notificationId: 'notif_1',
      },
    });

    const result = await handler.handleAction(
      'DONE' as never,
      'rem_1' as never,
    );

    expect(result.success).toBe(true);
    expect(mockSchedulingEngine.calculateNextFireTs).toHaveBeenCalled();
    expect(mockReminderRepo.update).toHaveBeenCalledWith(
      'rem_1',
      expect.objectContaining({ nextFireTs: '2026-03-08T09:00:00.000Z' }),
    );
    expect(mockNotificationService.scheduleLocal).toHaveBeenCalled();
  });

  test('snoozes reminder by 15 minutes and schedules follow-up notification', async () => {
    const result = await handler.handleAction(
      'SNOOZE_15M' as never,
      'rem_1' as never,
    );

    expect(result.success).toBe(true);
    expect(mockCalculateSnoozeTime).toHaveBeenCalled();
    expect(mockReminderRepo.update).toHaveBeenCalledWith(
      'rem_1',
      expect.objectContaining({ nextFireTs: '2026-03-07T12:15:00.000Z' }),
    );
    expect(mockNotificationService.scheduleLocal).toHaveBeenCalled();
  });

  test('returns failure when reminder cannot be found', async () => {
    mockReminderRepo.findById.mockResolvedValueOnce({
      success: false,
      error: new Error('missing reminder'),
    });

    const result = await handler.handleAction(
      'DONE' as never,
      'rem_missing' as never,
    );

    expect(result.success).toBe(false);
  });

  test('wires background handler during initialization helper', async () => {
    initializeNotificationActions();

    expect(
      mockNotificationService.setBackgroundActionHandler,
    ).toHaveBeenCalledTimes(1);
    const callback =
      mockNotificationService.setBackgroundActionHandler.mock.calls[0]?.[0];
    expect(typeof callback).toBe('function');

    await callback('DONE', 'rem_1');
    expect(mockTaskRepo.update).toHaveBeenCalled();
  });
});
