import { Injectable } from '@nestjs/common';
import { randomInt } from 'crypto';

import { RedisService } from '../../../infrastructure/redis/redis.service';

@Injectable()
export class PasswordResetService {
  private readonly codeExpiration = 60 * 10;

  constructor(private readonly redisService: RedisService) {}

  generateCode(): string {
    return randomInt(100000, 1000000).toString();
  }

  async saveCode(userId: number, code: string): Promise<void> {
    const key = `password-reset:${userId}`;

    await this.redisService.set(key, code, this.codeExpiration);
  }

  async getCode(userId: number): Promise<string | null> {
    const key = `password-reset:${userId}`;

    return this.redisService.get(key);
  }

  async consumeCode(userId: number, code: string): Promise<boolean> {
    return this.redisService.consumeIfEqual(`password-reset:${userId}`, code);
  }

  async deleteCode(userId: number): Promise<void> {
    const key = `password-reset:${userId}`;

    await this.redisService.delete(key);
  }

  async recordAttempt(userId: number): Promise<boolean> {
    const count = await this.redisService.incrementWithExpiration(
      `password-reset-attempts:${userId}`,
      this.codeExpiration,
    );
    return count <= 5;
  }
}
