import type { RolesService } from '../../roles/roles.service';
import type { EmailQueue } from '../../../infrastructure/queue/email.queue';
import type { EmailVerificationService } from '../../../infrastructure/verification/email-verification.service';
import type { UsersRepository } from '../repositories/users.repository';
import { UsersService } from './users.service';

describe('UsersService', () => {
  const repository = {
    findByEmail: jest.fn(),
  };
  const service = new UsersService(
    repository as unknown as UsersRepository,
    {} as RolesService,
    {} as EmailQueue,
    {} as EmailVerificationService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('normalizes e-mail before querying', async () => {
    repository.findByEmail.mockResolvedValue(null);

    await service.findByEmail('  Maria@Example.COM ');

    expect(repository.findByEmail).toHaveBeenCalledWith('maria@example.com');
  });
});
