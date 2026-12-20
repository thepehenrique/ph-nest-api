import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { redisOptions } from './redis-options';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly redis: Redis;

  constructor(configService: ConfigService) {
    this.redis = new Redis({
      ...redisOptions(configService),
    });
    this.redis.on('error', (error) => {
      this.logger.error(`Falha na conexão com Redis: ${error.message}`);
    });
  }

  async set(key: string, value: string, ttl?: number): Promise<void> {
    if (ttl) {
      await this.redis.set(key, value, 'EX', ttl);
      return;
    }

    await this.redis.set(key, value);
  }

  async get(key: string): Promise<string | null> {
    return this.redis.get(key);
  }

  async delete(key: string): Promise<void> {
    await this.redis.del(key);
  }

  async consumeIfEqual(key: string, value: string): Promise<boolean> {
    const result = await this.redis.eval(
      `if redis.call('GET', KEYS[1]) == ARGV[1] then
         redis.call('DEL', KEYS[1])
         return 1
       end
       return 0`,
      1,
      key,
      value,
    );
    return result === 1;
  }

  async ping(): Promise<string> {
    return this.redis.ping();
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit();
  }

  async increment(key: string): Promise<number> {
    return this.redis.incr(key);
  }

  async incrementWithExpiration(key: string, ttl: number): Promise<number> {
    return Number(
      await this.redis.eval(
        `local count = redis.call('INCR', KEYS[1])
       if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
       return count`,
        1,
        key,
        ttl,
      ),
    );
  }

  async createSession(
    sessionId: string,
    userId: number,
    passwordVersion: string,
    tokenHash: string,
    ttl: number,
  ): Promise<void> {
    await this.redis
      .multi()
      .hset(
        `session:${sessionId}`,
        'userId',
        String(userId),
        'version',
        passwordVersion,
        'current',
        tokenHash,
      )
      .expire(`session:${sessionId}`, ttl)
      .set(`refresh-session:${tokenHash}`, sessionId, 'EX', ttl)
      .exec();
  }

  async getSession(
    sessionId: string,
  ): Promise<{ userId: number; version: string } | null> {
    const session = await this.redis.hgetall(`session:${sessionId}`);
    if (!session.userId || !session.version) return null;
    return { userId: Number(session.userId), version: session.version };
  }

  async rotateSession(
    oldHash: string,
    newHash: string,
    ttl: number,
  ): Promise<string | null> {
    const result = await this.redis.eval(
      `
      local sid = redis.call('GET', KEYS[1])
      if not sid then return nil end
      local session = 'session:' .. sid
      if redis.call('HGET', session, 'current') ~= ARGV[1] then return nil end
      redis.call('HSET', session, 'current', ARGV[2])
      redis.call('EXPIRE', session, ARGV[3])
      redis.call('SET', KEYS[2], sid, 'EX', ARGV[3])
      return sid
    `,
      2,
      `refresh-session:${oldHash}`,
      `refresh-session:${newHash}`,
      oldHash,
      newHash,
      ttl,
    );
    return typeof result === 'string' ? result : null;
  }

  async revokeSessionByRefreshToken(tokenHash: string): Promise<void> {
    await this.redis.eval(
      `
      local sid = redis.call('GET', KEYS[1])
      if sid then redis.call('DEL', 'session:' .. sid) end
      return 1
    `,
      1,
      `refresh-session:${tokenHash}`,
    );
  }
}
