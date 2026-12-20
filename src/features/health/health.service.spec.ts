import type { DataSource } from 'typeorm';

import type { RedisService } from '../../infrastructure/redis/redis.service';
import { HealthService } from './health.service';

describe('HealthService', () => {
  const dataSource = { query: jest.fn() };
  const redisService = { ping: jest.fn() };
  const service = new HealthService(
    dataSource as unknown as DataSource,
    redisService as unknown as RedisService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('reports ready when database and Redis are available', async () => {
    dataSource.query.mockResolvedValue([{ '?column?': 1 }]);
    redisService.ping.mockResolvedValue('PONG');

    await expect(service.checkReadiness()).resolves.toEqual({
      status: 'ok',
      services: { database: 'up', redis: 'up' },
    });
  });

  it('reports each unavailable dependency', async () => {
    dataSource.query.mockRejectedValue(new Error('database unavailable'));
    redisService.ping.mockRejectedValue(new Error('redis unavailable'));

    await expect(service.checkReadiness()).resolves.toEqual({
      status: 'error',
      services: { database: 'down', redis: 'down' },
    });
  });
});
