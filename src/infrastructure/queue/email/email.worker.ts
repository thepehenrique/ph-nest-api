import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job, Worker } from 'bullmq';
import Redis from 'ioredis';

import { EmailService } from '../email/email.service';
import { redisOptions } from '../../redis/redis-options';

interface EmailJob {
  userId: number;
  email: string;
  code?: string;
}

@Injectable()
export class EmailWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EmailWorker.name);
  private worker!: Worker<EmailJob>;
  private connection!: Redis;

  constructor(
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
  ) {}

  onModuleInit(): void {
    this.connection = new Redis({
      ...redisOptions(this.configService),
      maxRetriesPerRequest: null,
    });
    this.worker = new Worker<EmailJob>(
      'email',
      async (job: Job<EmailJob>) => {
        if (job.name === 'send-welcome-email') {
          await this.emailService.sendWelcomeEmail(job.data.email);

          return;
        }

        if (job.name === 'send-verification-email') {
          if (!job.data.code) {
            throw new Error('Código de verificação não informado.');
          }

          await this.emailService.sendVerificationEmail(
            job.data.email,
            job.data.code,
          );
        }

        if (job.name === 'send-password-reset-email') {
          if (!job.data.code) {
            throw new Error('Código de recuperação não informado.');
          }

          await this.emailService.sendPasswordResetEmail(
            job.data.email,
            job.data.code,
          );
        }
      },
      {
        connection: this.connection,
      },
    );

    this.worker.on('active', (job) => {
      this.logger.log(`Processando job: ${job.id}`);
    });

    this.worker.on('completed', (job) => {
      this.logger.log(`Job concluído: ${job.id}`);
    });

    this.worker.on('failed', (job, error) => {
      this.logger.error(`Job falhou: ${job?.id}`, error.stack);
    });

    this.worker.on('error', (error) => {
      this.logger.error('Erro no worker', error.stack);
    });

    this.logger.log('Email worker iniciado');
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker.close();
    this.connection.disconnect();
  }
}
