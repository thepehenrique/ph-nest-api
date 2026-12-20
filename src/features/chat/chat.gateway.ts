import { JwtService } from '@nestjs/jwt';
import { Logger, UseGuards, UsePipes, ValidationPipe } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { DefaultEventsMap, Server, Socket } from 'socket.io';
import { SendMessageDto } from './dto/send-message.dto';
import { CallRequestDto } from './dto/call-request.dto';
import { WebRTCAnswerDto } from './dto/web-rtc-answer.dto';
import { WebRTCOfferDto } from './dto/web-rtc-offer.dto';
import { WebRTCIceCandidateDto } from './dto/web-rtc-ice-candidate.dto';
import { UsersService } from '../users/services/users.service';
import { TypingDto } from './dto/typing.dto';
import { ChatAuthGuard } from './chat-auth.guard';
import { RefreshTokenService } from '../auth/services/refresh-token.service';

interface SocketAuth {
  token?: unknown;
}

interface JwtPayload {
  sub: number;
  sid: string;
  email: string;
  role: string;
}

interface SocketData {
  userId: number;
}

type AuthenticatedSocket = Socket<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  SocketData
>;

@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
@WebSocketGateway({ maxHttpBufferSize: 1_000_000 })
@UseGuards(ChatAuthGuard)
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(ChatGateway.name);
  private readonly connectedUsers = new Map<number, Set<string>>();
  private readonly eventCounters = new Map<
    string,
    { count: number; resetAt: number }
  >();

  @WebSocketServer()
  private readonly server: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
    private readonly sessions: RefreshTokenService,
  ) {}

  async handleConnection(client: AuthenticatedSocket): Promise<void> {
    try {
      const auth = client.handshake.auth as SocketAuth;
      const token = auth.token;

      if (typeof token !== 'string') {
        client.disconnect(true);
        return;
      }

      const payload = this.jwtService.verify<JwtPayload>(token);
      const user = await this.usersService.findByIdForAuthentication(
        payload.sub,
      );

      if (
        !user ||
        !user.isActive ||
        !(await this.sessions.isValid(payload.sid, user))
      ) {
        client.disconnect(true);
        return;
      }

      client.data.userId = user.id;
      await client.join(this.userRoom(user.id));

      const sockets = this.connectedUsers.get(user.id) ?? new Set<string>();
      const wasOffline = sockets.size === 0;
      sockets.add(client.id);
      this.connectedUsers.set(user.id, sockets);

      const onlineUserIds = [...this.connectedUsers.keys()].filter(
        (userId) => userId !== user.id,
      );

      client.emit('online_users', { userIds: onlineUserIds });

      if (wasOffline) {
        await this.emitAuthorized('user_online', { userId: user.id });
      }

      this.logger.log(`Usuário ${user.id} conectado`);
    } catch {
      client.disconnect(true);
    }
  }

  @SubscribeMessage('send_message')
  async handleMessage(
    client: AuthenticatedSocket,
    data: SendMessageDto,
  ): Promise<void> {
    this.assertEventRate(client);
    const senderId = client.data.userId;

    await this.emitToUser(data.receiverId, 'new_message', {
      senderId,
      receiverId: data.receiverId,
      content: data.content,
    });
  }

  async handleDisconnect(client: AuthenticatedSocket): Promise<void> {
    const userId = client.data.userId;

    if (typeof userId !== 'number') {
      return;
    }

    const sockets = this.connectedUsers.get(userId);

    sockets?.delete(client.id);
    this.eventCounters.delete(client.id);

    if (!sockets || sockets.size === 0) {
      this.connectedUsers.delete(userId);
      await this.emitAuthorized('user_offline', { userId });
    }

    this.logger.log(`Usuário ${userId} desconectado`);
  }

  @SubscribeMessage('typing')
  async handleTyping(
    client: AuthenticatedSocket,
    data: TypingDto,
  ): Promise<void> {
    this.assertEventRate(client);
    const senderId = client.data.userId;

    await this.emitToUser(data.receiverId, 'user_typing', {
      userId: senderId,
    });
  }

  @SubscribeMessage('call_request')
  async handleCallRequest(
    client: AuthenticatedSocket,
    data: CallRequestDto,
  ): Promise<void> {
    this.assertEventRate(client);
    const callerId = client.data.userId;

    await this.emitToUser(data.receiverId, 'incoming_call', {
      callerId,
    });
  }

  @SubscribeMessage('call_accepted')
  async handleCallAccepted(
    client: AuthenticatedSocket,
    data: CallRequestDto,
  ): Promise<void> {
    this.assertEventRate(client);
    await this.emitToUser(data.receiverId, 'call_accepted', {
      receiverId: client.data.userId,
    });
  }

  @SubscribeMessage('call_rejected')
  async handleCallRejected(
    client: AuthenticatedSocket,
    data: CallRequestDto,
  ): Promise<void> {
    this.assertEventRate(client);
    await this.emitToUser(data.receiverId, 'call_rejected', {
      receiverId: client.data.userId,
    });
  }

  @SubscribeMessage('call_ended')
  async handleCallEnded(
    client: AuthenticatedSocket,
    data: CallRequestDto,
  ): Promise<void> {
    this.assertEventRate(client);
    await this.emitToUser(data.receiverId, 'call_ended', {
      userId: client.data.userId,
    });
  }

  @SubscribeMessage('webrtc_offer')
  async handleOffer(
    client: AuthenticatedSocket,
    data: WebRTCOfferDto,
  ): Promise<void> {
    this.assertEventRate(client);
    await this.emitToUser(data.receiverId, 'webrtc_offer', {
      callerId: client.data.userId,
      offer: data.offer,
    });
  }

  @SubscribeMessage('webrtc_answer')
  async handleAnswer(
    client: AuthenticatedSocket,
    data: WebRTCAnswerDto,
  ): Promise<void> {
    this.assertEventRate(client);
    await this.emitToUser(data.receiverId, 'webrtc_answer', {
      receiverId: client.data.userId,
      answer: data.answer,
    });
  }

  @SubscribeMessage('webrtc_ice_candidate')
  async handleIceCandidate(
    client: AuthenticatedSocket,
    data: WebRTCIceCandidateDto,
  ): Promise<void> {
    this.assertEventRate(client);
    await this.emitToUser(data.receiverId, 'webrtc_ice_candidate', {
      senderId: client.data.userId,
      candidate: data.candidate,
    });
  }

  private async emitToUser(
    userId: number,
    event: string,
    payload: Record<string, unknown>,
  ): Promise<void> {
    if (this.connectedUsers.has(userId)) {
      await this.emitAuthorized(event, payload, this.userRoom(userId));
    }
  }

  private async emitAuthorized(
    event: string,
    payload: Record<string, unknown>,
    room?: string,
  ): Promise<void> {
    const sockets = await (
      room ? this.server.in(room) : this.server
    ).fetchSockets();
    await Promise.all(
      sockets.map(async (socket) => {
        try {
          const token: unknown = (socket.handshake.auth as SocketAuth).token;
          if (typeof token !== 'string') throw new Error('Missing token');
          const jwt = await this.jwtService.verifyAsync<JwtPayload>(token);
          const user = await this.usersService.findByIdForAuthentication(
            jwt.sub,
          );
          const data = socket.data as Partial<SocketData>;
          if (
            !user?.isActive ||
            user.id !== data.userId ||
            !(await this.sessions.isValid(jwt.sid, user))
          ) {
            throw new Error('Invalid session');
          }
          socket.emit(event, payload);
        } catch {
          socket.disconnect(true);
        }
      }),
    );
  }

  private userRoom(userId: number): string {
    return `user:${userId}`;
  }

  private assertEventRate(client: AuthenticatedSocket): void {
    const now = Date.now();
    const current = this.eventCounters.get(client.id);

    if (!current || current.resetAt <= now) {
      this.eventCounters.set(client.id, { count: 1, resetAt: now + 1000 });
      return;
    }

    current.count += 1;

    if (current.count > 30) {
      throw new WsException('Muitos eventos. Tente novamente em instantes.');
    }
  }
}
