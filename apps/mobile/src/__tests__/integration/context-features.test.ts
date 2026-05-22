import { VoiceService } from '../../services/VoiceService';
import { LocationService } from '../../services/LocationService';
import { CalendarConflictService } from '../../services/CalendarConflictService';
import { calendarService } from '../../services/CalendarService';
import { NaturalLanguageParser } from '../../services/NaturalLanguageParser';

jest.mock('../../services/VoiceService', () => {
  class MockVoiceService {
    private transcript = '';
    private static instance: MockVoiceService | null = null;

    static getInstance(): MockVoiceService {
      if (!MockVoiceService.instance) {
        MockVoiceService.instance = new MockVoiceService();
      }

      return MockVoiceService.instance;
    }

    async initialize() {
      return { success: true };
    }

    async startListening() {
      return { success: true };
    }

    getCurrentTranscript() {
      return this.transcript;
    }

    handleSpeechResults(event: { value: string[] }) {
      this.transcript = event.value[0] ?? '';
    }
  }

  return { VoiceService: MockVoiceService };
});

jest.mock('../../services/LocationService', () => {
  class MockLocationService {
    private static instance: MockLocationService | null = null;
    private monitoredRegions: Array<{ identifier: string }> = [];

    static getInstance(): MockLocationService {
      if (!MockLocationService.instance) {
        MockLocationService.instance = new MockLocationService();
      }

      return MockLocationService.instance;
    }

    async startMonitoring(reminder: { id: string }) {
      this.monitoredRegions.push({ identifier: `reminder_${reminder.id}` });
      return { success: true };
    }

    getMonitoredRegions() {
      return this.monitoredRegions;
    }
  }

  return { LocationService: MockLocationService };
});

jest.mock('../../services/CalendarService', () => ({
  calendarService: {
    isTimeConflicting: jest.fn(),
    getProviders: jest.fn(),
    getBusyTimeSlots: jest.fn(),
  },
}));

describe('context-features integration', () => {
  const mockCalendarService = calendarService as jest.Mocked<typeof calendarService>;
  beforeEach(() => {
    jest.clearAllMocks();
    Reflect.set(LocationService as unknown as object, 'instance', null);
    Reflect.set(CalendarConflictService as unknown as object, 'instance', null);
    Reflect.set(VoiceService as unknown as object, 'instance', null);
  });

  test('voice transcript parses and passes through calendar conflict resolution', async () => {
    mockCalendarService.isTimeConflicting.mockResolvedValue({
      success: true,
      data: {
        hasConflict: false,
        conflictingEvents: [],
        suggestedTimes: [],
      },
    });

    const voiceService = VoiceService.getInstance();
    await voiceService.initialize();
    await voiceService.startListening({ language: 'en-US' });
    (
      voiceService as unknown as {
        handleSpeechResults: (event: { value: string[] }) => void;
      }
    ).handleSpeechResults({
      value: ['Meeting tomorrow at 2pm'],
    });

    const parser = new NaturalLanguageParser('America/New_York');
    const parsed = parser.parse(voiceService.getCurrentTranscript());

    const conflictService = CalendarConflictService.getInstance();
    const result = await conflictService.checkAndSuggestTime(
      parsed.datetime as never,
      30,
      {
        avoidConflicts: true,
        respectQuietHours: true,
        timezone: 'America/New_York',
      },
    );

    expect(parsed.hasReminder).toBe(true);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.hasConflict).toBe(false);
    }
  });

  test('location reminder monitoring starts and calendar integration is available', async () => {
    mockCalendarService.getProviders.mockResolvedValue([
      { id: 'google', name: 'Google Calendar', isConnected: true },
      { id: 'microsoft', name: 'Microsoft Calendar', isConnected: false },
    ]);

    const locationService = LocationService.getInstance();
    const monitorResult = await locationService.startMonitoring({
      id: 'rem_loc_1',
      taskId: 'task_1',
      type: 'location',
      geoLat: 37.7749,
      geoLng: -122.4194,
      radiusM: 100,
    } as never);

    const conflictService = CalendarConflictService.getInstance();
    const hasCalendar = await conflictService.isCalendarIntegrationAvailable();

    expect(monitorResult.success).toBe(true);
    expect(locationService.getMonitoredRegions()).toHaveLength(1);
    expect(hasCalendar).toBe(true);
  });
});
