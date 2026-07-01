import { Injectable, Logger } from '@nestjs/common';
import { AiClientService } from './ai-client.service';
import { PrismaService } from '../prisma/prisma.service';

export interface SemanticResult {
  taskId: string;
  content: string;
  listId: string;
  listName: string;
  score: number;
}

@Injectable()
export class AiSearchService {
  private readonly logger = new Logger(AiSearchService.name);

  constructor(
    private readonly ai: AiClientService,
    private readonly prisma: PrismaService,
  ) {}

  async semanticSearch(userId: string, query: string, limit = 10): Promise<SemanticResult[]> {
    if (!this.ai.enabled) return [];
    try {
      const queryEmbed = await this.ai.embed(query);
      const lists = await this.prisma.list.findMany({
        where: { userId, isDeleted: false },
        select: { id: true, name: true },
      });
      const listIds = lists.map((l) => l.id);
      const listNameById = new Map(lists.map((l) => [l.id, l.name]));
      if (listIds.length === 0) return [];

      const tasks = await this.prisma.task.findMany({
        where: { listId: { in: listIds }, isDeleted: false },
        select: { id: true, content: true, notes: true, listId: true },
        take: 200,
      });
      if (tasks.length === 0) return [];

      const batchTexts = tasks.map((t) => `${t.content}${t.notes ? ' ' + t.notes : ''}`);
      const embeddings = await this.embedBatch(batchTexts);

      const scored = tasks.map((t, i) => ({
        taskId: t.id,
        content: t.content,
        listId: t.listId,
        listName: listNameById.get(t.listId) ?? '',
        score: this.cosine(queryEmbed.vector, embeddings[i]),
      }));
      scored.sort((a, b) => b.score - a.score);
      return scored.slice(0, limit);
    } catch (err) {
      this.logger.error(`Semantic search failed: ${(err as Error).message}`);
      return [];
    }
  }

  private async embedBatch(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const res = await fetch(`${this.ai.baseUrl}/embeddings`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.ai.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ model: 'text-embedding-3-small', input: texts }),
    });
    if (!res.ok) throw new Error(`Batch embed failed (${res.status})`);
    const data: any = await res.json();
    return (data.data as Array<{ embedding: number[] }>).sort((a, b) => 0).map((d) => d.embedding);
  }

  private cosine(a: number[], b: number[]): number {
    if (!a.length || a.length !== b.length) return 0;
    let dot = 0, magA = 0, magB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      magA += a[i] * a[i];
      magB += b[i] * b[i];
    }
    const denom = Math.sqrt(magA) * Math.sqrt(magB);
    return denom === 0 ? 0 : dot / denom;
  }
}
