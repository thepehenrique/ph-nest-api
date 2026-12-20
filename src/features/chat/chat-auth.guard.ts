import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { WsException } from '@nestjs/websockets';
import { Socket } from 'socket.io';
import { UsersService } from '../users/services/users.service';
import { RefreshTokenService } from '../auth/services/refresh-token.service';

@Injectable()
export class ChatAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly users: UsersService,
    private readonly sessions: RefreshTokenService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const client = context.switchToWs().getClient<Socket>();
    try {
      const token: unknown = (client.handshake.auth as { token?: unknown })
        .token;
      if (typeof token !== 'string') throw new Error('Missing token');
      const payload = await this.jwt.verifyAsync<{ sub: number; sid: string }>(
        token,
      );
      const user = await this.users.findByIdForAuthentication(payload.sub);
      const data = client.data as { userId?: unknown };
      if (
        !user?.isActive ||
        data.userId !== user.id ||
        !(await this.sessions.isValid(payload.sid, user))
      ) {
        throw new Error('Inactive session');
      }
      return true;
    } catch {
      client.disconnect(true);
      throw new WsException('Sessão inválida ou expirada.');
    }
  }
}
