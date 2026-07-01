import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LlmResponse {
  content: string;
  model: string;
  usage?: { promptTokens?: number; completionTokens?: number };
}

export interface EmbeddingResponse {
  vector: number[];
  model: string;
}

@Injectable()
export class AiClientService {
  private readonly logger = new Logger(AiClientService.name);
  readonly apiKey: string;
  readonly baseUrl: string;
  readonly chatModel: string;
  readonly embeddingModel: string;
  readonly enabled: boolean;

  constructor(private readonly config: ConfigService) {
    this.apiKey = this.config.get<string>('OPENROUTER_API_KEY') ?? '';
    this.baseUrl = this.config.get<string>('OPENROUTER_BASE_URL') ?? 'https://openrouter.ai/api/v1';
    this.chatModel = this.config.get<string>('AI_CHAT_MODEL') ?? 'nvidia/nemotron-3-super-120b-a12b';
    this.embeddingModel = this.config.get<string>('AI_EMBEDDING_MODEL') ?? 'text-embedding-3-small';
    this.enabled = this.apiKey.length > 0;
    if (!this.enabled) {
      this.logger.warn('OPENROUTER_API_KEY not set — AI features will fall back to non-AI mode');
    }
  }

  async chat(messages: ChatMessage[], opts?: { temperature?: number; maxTokens?: number }): Promise<LlmResponse> {
    if (!this.enabled) throw new Error('AI client not configured');
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.chatModel,
        messages,
        temperature: opts?.temperature ?? 0.3,
        max_tokens: opts?.maxTokens ?? 800,
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`LLM request failed (${res.status}): ${text.slice(0, 200)}`);
    }
    const data: any = await res.json();
    return {
      content: data.choices?.[0]?.message?.content ?? '',
      model: data.model ?? this.chatModel,
      usage: {
        promptTokens: data.usage?.prompt_tokens,
        completionTokens: data.usage?.completion_tokens,
      },
    };
  }

  async chatJson<T = unknown>(messages: ChatMessage[], opts?: { temperature?: number; maxTokens?: number }): Promise<T> {
    const { content } = await this.chat(messages, opts);
    const cleaned = content.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
    return JSON.parse(cleaned) as T;
  }

  async embed(text: string): Promise<EmbeddingResponse> {
    if (!this.enabled) throw new Error('AI client not configured');
    const res = await fetch(`${this.baseUrl}/embeddings`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ model: this.embeddingModel, input: text }),
    });
    if (!res.ok) {
      const text2 = await res.text().catch(() => '');
      throw new Error(`Embedding request failed (${res.status}): ${text2.slice(0, 200)}`);
    }
    const data: any = await res.json();
    return { vector: data.data?.[0]?.embedding ?? [], model: data.model ?? this.embeddingModel };
  }
}
