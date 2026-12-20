import type { RedisService } from '../../../infrastructure/redis/redis.service';
import { PasswordResetService } from './password-reset.service';

describe('PasswordResetService', () => {
  it('generates a six-digit code using the secure generator', () => {
    const service = new PasswordResetService({} as RedisService);

    for (let attempt = 0; attempt < 100; attempt += 1) {
      expect(service.generateCode()).toMatch(/^\d{6}$/);
    }
  });

  it('limits attempts per user independently of the request IP', async () => {
    const redis = {
      incrementWithExpiration: jest
        .fn()
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(6),
    };
    const service = new PasswordResetService(redis as unknown as RedisService);
    await expect(service.recordAttempt(42)).resolves.toBe(true);
    await expect(service.recordAttempt(42)).resolves.toBe(false);
    expect(redis.incrementWithExpiration).toHaveBeenCalledWith(
      'password-reset-attempts:42',
      600,
    );
  });
});
