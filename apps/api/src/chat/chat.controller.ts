import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ChatDto } from './chat.dto';
import { ChatService } from './chat.service';

@Controller('chat')
@UseGuards(ThrottlerGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post()
  @HttpCode(200)
  chat(@Body() body: ChatDto) {
    return this.chatService.chat(body);
  }
}
