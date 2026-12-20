import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import Redis from 'ioredis';
import { randomUUID } from 'crypto';
import { redisOptions } from '../redis/redis-options';

@Injectable()
export class EmailQueue implements OnModuleDestroy {
  private readonly queue: Queue;
  private readonly connection: Redis;

  constructor(configService: ConfigService) {
    this.connection = new Redis({
      ...redisOptions(configService),
      maxRetriesPerRequest: null,
    });
    this.queue = new Queue('email', {
      connection: this.connection,
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.queue.close();
    this.connection.disconnect();
  }

  async addWelcomeEmail(userId: number, email: string): Promise<void> {
    await this.queue.add(
      'send-welcome-email',
      {
        userId,
        email,
      },
      {
        jobId: `welcome-email-${userId}`,

        attempts: 3,

        backoff: {
          type: 'exponential',
          delay: 5000,
        },

        removeOnComplete: true,
        removeOnFail: false,
      },
    );
  }

  async addVerificationEmail(
    userId: number,
    email: string,
    code: string,
  ): Promise<void> {
    await this.queue.add(
      'send-verification-email',
      {
        userId,
        email,
        code,
      },
      {
        jobId: `verification-email-${userId}-${randomUUID()}`,

        attempts: 3,

        backoff: {
          type: 'exponential',
          delay: 5000,
        },

        removeOnComplete: true,
        removeOnFail: false,
      },
    );
  }

  async addPasswordResetEmail(
    userId: number,
    email: string,
    resetCode: string,
  ): Promise<void> {
    await this.queue.add(
      'send-password-reset-email',
      {
        userId,
        email,
        code: resetCode,
      },
      {
        jobId: `password-reset-email-${userId}-${Date.now()}`,

        attempts: 3,

        backoff: {
          type: 'exponential',
          delay: 5000,
        },

        removeOnComplete: true,
        removeOnFail: false,
      },
    );
  }
}
