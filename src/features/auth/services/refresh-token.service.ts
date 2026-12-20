import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'crypto';
import { RedisService } from 'src/infrastructure/redis/redis.service';
import { UserEntity } from '../../users/entities/users.entity';

@Injectable()
export class RefreshTokenService {
  constructor(
    private readonly redisService: RedisService,
    private readonly configService: ConfigService,
  ) {}

  generate(): string {
    return randomBytes(64).toString('hex');
  }

  hash(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  async create(
    user: UserEntity,
  ): Promise<{ sessionId: string; refreshToken: string }> {
    const sessionId = randomBytes(32).toString('hex');
    const refreshToken = this.generate();
    await this.redisService.createSession(
      sessionId,
      user.id,
      this.hash(user.password),
      this.hash(refreshToken),
      this.ttl(),
    );
    return { sessionId, refreshToken };
  }

  async rotate(
    token: string,
  ): Promise<{ sessionId: string; refreshToken: string } | null> {
    const refreshToken = this.generate();
    const sessionId = await this.redisService.rotateSession(
      this.hash(token),
      this.hash(refreshToken),
      this.ttl(),
    );
    return sessionId ? { sessionId, refreshToken } : null;
  }

  async isValid(sessionId: string, user: UserEntity): Promise<boolean> {
    if (!sessionId || !user.password) return false;
    const session = await this.redisService.getSession(sessionId);
    return (
      !!session &&
      session.userId === user.id &&
      session.version === this.hash(user.password)
    );
  }

  async getUserId(sessionId: string): Promise<number | null> {
    return (await this.redisService.getSession(sessionId))?.userId ?? null;
  }

  async revoke(token: string): Promise<void> {
    await this.redisService.revokeSessionByRefreshToken(this.hash(token));
  }

  private ttl(): number {
    return this.configService.getOrThrow<number>('REFRESH_TOKEN_EXPIRES_IN');
  }
}
