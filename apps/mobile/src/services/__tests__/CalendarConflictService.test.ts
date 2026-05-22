import { CalendarConflictService } from '../CalendarConflictService';
import { calendarService } from '../CalendarService';
import dayjs from 'dayjs';

jest.mock('../CalendarService', () => ({
  calendarService: {
    isTimeConflicting: jest.fn(),
    getProviders: jest.fn(),
    getBusyTimeSlots: jest.fn(),
  },
}));

describe('CalendarConflictService', () => {
  const timezone = 'America/New_York';
  const baseTime = '2026-03-07T14:00:00.000Z';
  const mockCalendarService = calendarService as jest.Mocked<typeof calendarService>;

  beforeEach(() => {
    jest.clearAllMocks();
    (
      CalendarConflictService as unknown as {
        instance: CalendarConflictService | null;
      }
    ).instance = null;
  });

  test('returns original time when conflict avoidance is disabled in options', async () => {
    const service = CalendarConflictService.getInstance();

    const result = await service.checkAndSuggestTime(baseTime as never, 20, {
      avoidConflicts: false,
      respectQuietHours: true,
      timezone,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.suggestedTime).toBe(baseTime);
      expect(result.data.hasConflict).toBe(false);
    }
    expect(mockCalendarService.isTimeConflicting).not.toHaveBeenCalled();
  });

  test('uses original time when calendar reports no conflict', async () => {
    mockCalendarService.isTimeConflicting.mockResolvedValue({
      success: true,
      data: {
        hasConflict: false,
        conflictingEvents: [],
        suggestedTimes: ['2026-03-07T14:30:00.000Z'],
      },
    });

    const service = CalendarConflictService.getInstance();
    const result = await service.checkAndSuggestTime(baseTime as never, 20, {
      avoidConflicts: true,
      respectQuietHours: true,
      timezone,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.suggestedTime).toBe(baseTime);
      expect(result.data.hasConflict).toBe(false);
      expect(result.data.alternativeTimes).toEqual([
        '2026-03-07T14:30:00.000Z',
      ]);
    }
  });

  test('finds and returns a conflict-free alternative time', async () => {
    mockCalendarService.isTimeConflicting
      .mockResolvedValueOnce({
        success: true,
        data: {
          hasConflict: true,
          conflictingEvents: [{
            id: 'evt_1',
            title: 'Standup',
            startTime: '2026-03-07T14:00:00.000Z',
            endTime: '2026-03-07T14:30:00.000Z',
            isAllDay: false,
          }],
          suggestedTimes: [],
        },
      })
      .mockResolvedValueOnce({
        success: true,
        data: { hasConflict: true, conflictingEvents: [] },
      })
      .mockResolvedValueOnce({
        success: true,
        data: { hasConflict: false, conflictingEvents: [] },
      });

    const service = CalendarConflictService.getInstance();
    const result = await service.checkAndSuggestTime(baseTime as never, 30, {
      avoidConflicts: true,
      respectQuietHours: true,
      timezone,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.hasConflict).toBe(true);
      expect(result.data.conflictReason).toContain('Standup');
      expect(result.data.suggestedTime).not.toBe(baseTime);
    }
  });

  test('returns conflict warning message when no alternative found', () => {
    const service = CalendarConflictService.getInstance();
    const msg = service.getConflictStatusMessage({
      originalTime: baseTime as never,
      suggestedTime: baseTime as never,
      hasConflict: true,
      conflictReason: 'Conflicts with planning',
      alternativeTimes: [],
    });

    expect(msg).toContain('Conflicts with planning');
    expect(msg).toContain('no alternative found');
  });

  test('reports calendar integration availability from connected providers', async () => {
    mockCalendarService.getProviders.mockResolvedValue([
      { id: 'google', name: 'Google Calendar', isConnected: false },
      { id: 'microsoft', name: 'Microsoft Calendar', isConnected: true },
    ]);

    const service = CalendarConflictService.getInstance();
    const available = await service.isCalendarIntegrationAvailable();

    expect(available).toBe(true);
  });

  test('returns busy summary for next 24h window', async () => {
    const nextBusyStart = dayjs().add(1, 'hour').toISOString();
    const nextBusyEnd = dayjs().add(2, 'hour').toISOString();

    mockCalendarService.getBusyTimeSlots.mockResolvedValue({
      success: true,
      data: [
        {
          startTime: nextBusyStart,
          endTime: nextBusyEnd,
          source: 'google',
        },
      ],
    });

    const service = CalendarConflictService.getInstance();
    const summary = await service.getBusyTimeSummary();

    expect(summary.success).toBe(true);
    if (summary.success) {
      expect(summary.data.busyPeriods).toBe(1);
      expect(summary.data.nextBusyTime).toBe(nextBusyStart);
    }
  });
});
