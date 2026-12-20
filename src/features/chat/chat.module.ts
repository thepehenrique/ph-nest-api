import { Module } from '@nestjs/common';

import { ChatService } from './chat.service';
import { ChatGateway } from './chat.gateway';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { ChatAuthGuard } from './chat-auth.guard';

@Module({
  imports: [AuthModule, UsersModule],
  providers: [ChatGateway, ChatService, ChatAuthGuard],
})
export class ChatModule {}
