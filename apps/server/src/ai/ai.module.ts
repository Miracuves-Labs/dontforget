import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { AiClientService } from './ai-client.service';
import { AiParseService } from './ai-parse.service';
import { AiSuggestService } from './ai-suggest.service';
import { AiSearchService } from './ai-search.service';
import { AiController } from './ai.controller';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [AiController],
  providers: [AiClientService, AiParseService, AiSuggestService, AiSearchService],
  exports: [AiClientService],
})
export class AiModule {}
