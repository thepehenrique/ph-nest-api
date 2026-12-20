import type { ConfigService } from '@nestjs/config';
import type { RedisService } from '../../../infrastructure/redis/redis.service';
import type { UserEntity } from '../../users/entities/users.entity';
import { RefreshTokenService } from './refresh-token.service';

describe('RefreshTokenService', () => {
  const redis = {
    createSession: jest.fn(),
    rotateSession: jest.fn(),
    getSession: jest.fn(),
    revokeSessionByRefreshToken: jest.fn(),
  };
  const config = { getOrThrow: jest.fn().mockReturnValue(604800) };
  const service = new RefreshTokenService(
    redis as unknown as RedisService,
    config as unknown as ConfigService,
  );
  const user = { id: 10, password: 'stored-bcrypt-hash' } as UserEntity;
  beforeEach(() => jest.resetAllMocks());

  it('stores a session without the plaintext refresh token', async () => {
    config.getOrThrow.mockReturnValue(604800);
    const result = await service.create(user);
    expect(redis.createSession).toHaveBeenCalledWith(
      result.sessionId,
      10,
      service.hash(user.password),
      service.hash(result.refreshToken),
      604800,
    );
  });

  it('rejects a session after a password change', async () => {
    redis.getSession.mockResolvedValue({
      userId: 10,
      version: service.hash('old-password-hash'),
    });
    await expect(service.isValid('sid', user)).resolves.toBe(false);
  });

  it('rejects a deleted or revoked session', async () => {
    redis.getSession.mockResolvedValue(null);
    await expect(service.isValid('sid', user)).resolves.toBe(false);
  });

  it('rotates the refresh token atomically', async () => {
    config.getOrThrow.mockReturnValue(604800);
    redis.rotateSession.mockResolvedValue('sid');
    const result = await service.rotate('old-token');
    expect(result?.sessionId).toBe('sid');
    expect(redis.rotateSession).toHaveBeenCalledWith(
      service.hash('old-token'),
      service.hash(result!.refreshToken),
      604800,
    );
  });
});
