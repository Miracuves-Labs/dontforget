import {
  Controller,
  Post,
  Get,
  Body,
  Query,
  Request,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AiParseService, ParsedTask } from './ai-parse.service';
import { AiSuggestService, TaskSuggestion } from './ai-suggest.service';
import { AiSearchService, SemanticResult } from './ai-search.service';
import { AiClientService } from './ai-client.service';

@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(
    private readonly parseService: AiParseService,
    private readonly suggestService: AiSuggestService,
    private readonly searchService: AiSearchService,
    private readonly aiClient: AiClientService,
  ) {}

  @Get('status')
  status() {
    return { enabled: this.aiClient.enabled, model: this.aiClient.enabled ? this.aiClient.chatModel : null };
  }

  @Post('parse')
  @HttpCode(HttpStatus.OK)
  async parse(@Request() req: any, @Body() body: { text: string }): Promise<{ parsed: ParsedTask; usedAi: boolean }> {
    const userId: string = req.user.sub;
    return this.parseService.parseFreeText(userId, body.text ?? '');
  }

  @Post('suggest')
  @HttpCode(HttpStatus.OK)
  async suggest(@Request() req: any, @Body() body: { task: string }): Promise<{ suggestion: TaskSuggestion; usedAi: boolean }> {
    const userId: string = req.user.sub;
    return this.suggestService.suggest(userId, body.task ?? '');
  }

  @Get('search')
  async search(
    @Request() req: any,
    @Query('q') q: string,
    @Query('limit') limit?: string,
  ): Promise<{ results: SemanticResult[] }> {
    const userId: string = req.user.sub;
    const query = (q ?? '').trim();
    if (query.length < 2) return { results: [] };
    const lim = limit ? Math.min(parseInt(limit, 10) || 10, 50) : 10;
    const results = await this.searchService.semanticSearch(userId, query, lim);
    return { results };
  }
}
