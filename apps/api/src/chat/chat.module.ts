import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { CalculatorModule } from '../calculator/calculator.module';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { LlmService } from './llm.service';

const chatRateLimit = Number(process.env.CHAT_RATE_LIMIT ?? 20);
const chatRateTtlMs = Number(process.env.CHAT_RATE_TTL_MS ?? 60_000);

@Module({
  imports: [
    CalculatorModule,
    ThrottlerModule.forRoot({
      throttlers: [
        {
          ttl:
            Number.isFinite(chatRateTtlMs) && chatRateTtlMs > 0
              ? chatRateTtlMs
              : 60_000,
          limit:
            Number.isFinite(chatRateLimit) && chatRateLimit > 0
              ? chatRateLimit
              : 20,
        },
      ],
      errorMessage:
        'The assistant is rate limited. Try again later. The calculator still works.',
    }),
  ],
  controllers: [ChatController],
  providers: [ChatService, LlmService],
})
export class ChatModule {}
