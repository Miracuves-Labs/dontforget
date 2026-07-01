import { Injectable, Logger } from '@nestjs/common';
import { AiClientService, ChatMessage } from './ai-client.service';
import { PrismaService } from '../prisma/prisma.service';

export interface TaskSuggestion {
  dueDate: string | null;
  priority: number;
  listName: string | null;
  tags: string[];
  reasoning: string;
}

@Injectable()
export class AiSuggestService {
  private readonly logger = new Logger(AiSuggestService.name);

  constructor(
    private readonly ai: AiClientService,
    private readonly prisma: PrismaService,
  ) {}

  async suggest(userId: string, taskContent: string): Promise<{ suggestion: TaskSuggestion; usedAi: boolean }> {
    if (!this.ai.enabled) {
      return { suggestion: this.defaultSuggestion(), usedAi: false };
    }
    try {
      const [lists, recentTasks] = await Promise.all([
        this.prisma.list.findMany({ where: { userId, isDeleted: false }, select: { name: true } }),
        this.prisma.task.findMany({
          where: { list: { userId }, isDeleted: false },
          select: { content: true, priority: true, dueDate: true },
          orderBy: { createdAt: 'desc' },
          take: 30,
        }),
      ]);

      const now = new Date().toISOString();
      const systemPrompt = `You are a productivity assistant for a todo app.
Given a task description and the user's recent task history, suggest the best scheduling.
Today: ${now}

Rules:
- dueDate: ISO 8601 datetime. Infer from content ("report" → end of week, "errand" → this weekend, deadline-ish → soon). null if truly undated.
- priority: 1, 2, or 3 based on urgency cues.
- listName: best matching existing list, or null.
- tags: 0-3 lowercase tags.
- reasoning: one sentence.

Existing lists: ${lists.map((l) => l.name).join(', ') || '(none)'}
Recent tasks (for pattern reference):
${recentTasks.map((t) => `- ${t.content} (pri ${t.priority ?? 1}${t.dueDate ? ', due' : ''})`).join('\n') || '(none)'}

Respond ONLY with valid JSON.`;

      const messages: ChatMessage[] = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `Task: "${taskContent}"` },
      ];
      const parsed = await this.ai.chatJson<Partial<TaskSuggestion>>(messages, {
        temperature: 0.3,
        maxTokens: 300,
      });
      return {
        suggestion: {
          dueDate: parsed.dueDate ?? null,
          priority: [1, 2, 3].includes(parsed.priority as number) ? (parsed.priority as number) : 1,
          listName: parsed.listName ?? null,
          tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 5).map((t) => String(t).toLowerCase()) : [],
          reasoning: String(parsed.reasoning ?? ''),
        },
        usedAi: true,
      };
    } catch (err) {
      this.logger.error(`AI suggest failed: ${(err as Error).message}`);
      return { suggestion: this.defaultSuggestion(), usedAi: false };
    }
  }

  private defaultSuggestion(): TaskSuggestion {
    return { dueDate: null, priority: 1, listName: null, tags: [], reasoning: 'Add an API key for smart suggestions.' };
  }
}
