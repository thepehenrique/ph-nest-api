import { ConfigService } from '@nestjs/config';
import { RedisOptions } from 'ioredis';

export function redisOptions(config: ConfigService): RedisOptions {
  const password = config.get<string>('REDIS_PASSWORD');
  return {
    host: config.getOrThrow<string>('REDIS_HOST'),
    port: config.getOrThrow<number>('REDIS_PORT'),
    ...(password ? { password } : {}),
    ...(config.get<boolean>('REDIS_TLS') ? { tls: {} } : {}),
  };
}
