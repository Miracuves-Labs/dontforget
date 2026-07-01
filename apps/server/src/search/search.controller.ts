import {
  Controller,
  Get,
  Query,
  UseGuards,
  Request,
  Logger,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SearchService } from './search.service';

@Controller('search')
@UseGuards(JwtAuthGuard)
export class SearchController {
  private readonly logger = new Logger(SearchController.name);

  constructor(private readonly searchService: SearchService) {}

  @Get()
  async search(
    @Request() req: { user: { sub: string } },
    @Query('q') q?: string,
  ) {
    const query = (q ?? '').trim();

    if (query.length < 2) {
      return { tasks: [] };
    }

    const userId = req.user.sub;
    this.logger.log(`Search by user ${userId}: "${query.slice(0, 50)}"`);

    const [tasks, lists] = await Promise.all([
      this.searchService.searchTasks(userId, query),
      this.searchService.searchLists(userId, query),
    ]);
    return { tasks, lists };
  }
}
