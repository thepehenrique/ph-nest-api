import { JwtService } from '@nestjs/jwt';
import { ChatGateway } from './chat.gateway';
import { UsersService } from '../users/services/users.service';
import { RefreshTokenService } from '../auth/services/refresh-token.service';

describe('ChatGateway recipient authorization', () => {
  const jwt = { verify: jest.fn(), verifyAsync: jest.fn() };
  const users = { findByIdForAuthentication: jest.fn() };
  const sessions = { isValid: jest.fn() };
  const receiver = {
    id: 'receiver-socket',
    data: { userId: 2 },
    handshake: { auth: { token: 'receiver-token' } },
    emit: jest.fn(),
    disconnect: jest.fn(),
    join: jest.fn(),
  };
  const sender = { data: { userId: 1 }, id: 'sender-socket' };
  const server = { fetchSockets: jest.fn(), in: jest.fn() };
  let gateway: ChatGateway;

  beforeEach(() => {
    jest.resetAllMocks();
    gateway = new ChatGateway(
      jwt as unknown as JwtService,
      users as unknown as UsersService,
      sessions as unknown as RefreshTokenService,
    );
    Object.assign(gateway, { server });
    server.fetchSockets.mockResolvedValue([]);
    server.in.mockReturnValue(server);
    jwt.verify.mockReturnValue({ sub: 2, sid: 'sid' });
    jwt.verifyAsync.mockResolvedValue({ sub: 2, sid: 'sid' });
    users.findByIdForAuthentication.mockResolvedValue({
      id: 2,
      isActive: true,
      password: 'hash',
    });
    sessions.isValid.mockResolvedValue(true);
  });

  it('delivers a message to an active recipient with a valid session', async () => {
    await gateway.handleConnection(receiver as never);
    receiver.emit.mockClear();
    server.fetchSockets.mockResolvedValue([receiver]);
    await gateway.handleMessage(sender as never, {
      receiverId: 2,
      content: 'Olá',
    });
    expect(receiver.emit).toHaveBeenCalledWith('new_message', {
      senderId: 1,
      receiverId: 2,
      content: 'Olá',
    });
  });

  it('disconnects a recipient whose session was revoked before delivery', async () => {
    await gateway.handleConnection(receiver as never);
    receiver.emit.mockClear();
    server.fetchSockets.mockResolvedValue([receiver]);
    sessions.isValid.mockResolvedValue(false);
    await gateway.handleMessage(sender as never, {
      receiverId: 2,
      content: 'Olá',
    });
    expect(receiver.emit).not.toHaveBeenCalled();
    expect(receiver.disconnect).toHaveBeenCalledWith(true);
  });

  it('does not deliver to an inactive recipient', async () => {
    await gateway.handleConnection(receiver as never);
    receiver.emit.mockClear();
    server.fetchSockets.mockResolvedValue([receiver]);
    users.findByIdForAuthentication.mockResolvedValue({
      id: 2,
      isActive: false,
    });
    await gateway.handleMessage(sender as never, {
      receiverId: 2,
      content: 'Olá',
    });
    expect(receiver.emit).not.toHaveBeenCalled();
    expect(receiver.disconnect).toHaveBeenCalledWith(true);
  });
});
