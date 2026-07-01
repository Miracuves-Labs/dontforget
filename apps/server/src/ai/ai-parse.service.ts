import { Injectable, Logger } from '@nestjs/common';
import { AiClientService, ChatMessage } from './ai-client.service';
import { PrismaService } from '../prisma/prisma.service';

export interface ParsedTask {
  title: string;
  notes: string | null;
  dueDate: string | null;
  priority: number;
  listName: string | null;
  tags: string[];
  confidence: number;
  rationale: string;
}

@Injectable()
export class AiParseService {
  private readonly logger = new Logger(AiParseService.name);

  constructor(
    private readonly ai: AiClientService,
    private readonly prisma: PrismaService,
  ) {}

  async parseFreeText(userId: string, input: string): Promise<{ parsed: ParsedTask; usedAi: boolean }> {
    if (!this.ai.enabled) {
      return { parsed: this.fallbackParse(input), usedAi: false };
    }
    try {
      const userLists = await this.prisma.list.findMany({
        where: { userId, isDeleted: false },
        select: { name: true },
      });
      const userTags = await this.prisma.tag.findMany({
        where: { userId },
        select: { name: true },
      });

      const now = new Date().toISOString();
      const systemPrompt = `You are a task parsing assistant for a todo app called "Don't Forget".
Given free-form text from the user, extract a structured task.
Today's date/time is: ${now}

Rules:
- title: a clean, concise task title (max 80 chars). Remove date/time words and fillers like "remind me to".
- notes: any extra detail that doesn't fit the title, or null.
- dueDate: ISO 8601 datetime if a date/time is mentioned or implied, else null. Resolve relative dates ("tomorrow", "next monday") to absolute.
- priority: 1 (low/default), 2 (medium), or 3 (high). Use 3 for "urgent", "asap", "important".
- listName: match one of the user's existing lists if the task clearly belongs there, else null.
- tags: 0-3 short lowercase tags (existing or new) that categorize the task.
- confidence: 0.0 to 1.0 — how certain you are about the extraction.
- rationale: one short sentence explaining your reasoning.

User's existing lists: ${userLists.map((l) => l.name).join(', ') || '(none)'}
User's existing tags: ${userTags.map((t) => t.name).join(', ') || '(none)'}

Respond ONLY with valid JSON, no markdown.`;

      const messages: ChatMessage[] = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: input },
      ];
      const parsed = await this.ai.chatJson<Omit<ParsedTask, 'confidence'> & { confidence?: number }>(messages, {
        temperature: 0.2,
        maxTokens: 400,
      });
      return {
        parsed: {
          title: String(parsed.title ?? input).slice(0, 200),
          notes: parsed.notes ?? null,
          dueDate: parsed.dueDate ?? null,
          priority: [1, 2, 3].includes(parsed.priority) ? parsed.priority : 1,
          listName: parsed.listName ?? null,
          tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 5).map((t) => String(t).toLowerCase()) : [],
          confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.7,
          rationale: String(parsed.rationale ?? ''),
        },
        usedAi: true,
      };
    } catch (err) {
      this.logger.error(`AI parse failed, falling back: ${(err as Error).message}`);
      return { parsed: this.fallbackParse(input), usedAi: false };
    }
  }

  private fallbackParse(input: string): ParsedTask {
    return {
      title: input.trim().slice(0, 200),
      notes: null,
      dueDate: null,
      priority: /urgent|asap|important/i.test(input) ? 3 : 1,
      listName: null,
      tags: [],
      confidence: 0.5,
      rationale: 'Parsed without AI — install an API key for smarter extraction.',
    };
  }
}
