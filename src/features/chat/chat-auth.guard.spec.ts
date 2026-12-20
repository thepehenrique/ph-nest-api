import { ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/services/users.service';
import { ChatAuthGuard } from './chat-auth.guard';
import { RefreshTokenService } from '../auth/services/refresh-token.service';

describe('ChatAuthGuard', () => {
  const jwt = { verifyAsync: jest.fn() };
  const users = { findByIdForAuthentication: jest.fn() };
  const sessions = { isValid: jest.fn().mockResolvedValue(true) };
  const client = {
    handshake: { auth: { token: 'token' } },
    data: { userId: 1 },
    disconnect: jest.fn(),
  };
  const context = {
    switchToWs: () => ({ getClient: () => client }),
  } as unknown as ExecutionContext;
  const guard = new ChatAuthGuard(
    jwt as unknown as JwtService,
    users as unknown as UsersService,
    sessions as unknown as RefreshTokenService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    sessions.isValid.mockResolvedValue(true);
  });

  it('allows an active authenticated user', async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: 1 });
    users.findByIdForAuthentication.mockResolvedValue({
      id: 1,
      isActive: true,
    });
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('disconnects when the token expires', async () => {
    jwt.verifyAsync.mockRejectedValue(new Error('expired'));
    await expect(guard.canActivate(context)).rejects.toThrow();
    expect(client.disconnect).toHaveBeenCalledWith(true);
  });

  it('disconnects an inactive user', async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: 1 });
    users.findByIdForAuthentication.mockResolvedValue({
      id: 1,
      isActive: false,
    });
    await expect(guard.canActivate(context)).rejects.toThrow();
    expect(client.disconnect).toHaveBeenCalledWith(true);
  });

  it('disconnects a user whose session has been revoked', async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: 1, sid: 'session' });
    users.findByIdForAuthentication.mockResolvedValue({
      id: 1,
      isActive: true,
    });
    sessions.isValid.mockResolvedValue(false);
    await expect(guard.canActivate(context)).rejects.toThrow();
    expect(client.disconnect).toHaveBeenCalledWith(true);
  });
});
