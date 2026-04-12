export type ReminderSuggestion = {
  title: string;
  confidence: number;
  source: 'voice' | 'history' | 'template';
};

export interface ReminderRepository {
  getSuggestions(input: string): Promise<ReminderSuggestion[]>;
  createQuickReminder(input: {
    title: string;
    listId?: string;
    dueAt?: string;
    source: 'app' | 'widget' | 'watch' | 'siri';
  }): Promise<{ id: string }>;
}
