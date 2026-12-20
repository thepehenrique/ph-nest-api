import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { QueryFailedError } from 'typeorm';
import { ROLES } from 'src/common/constants/roles.constants';
import { RolesService } from 'src/features/roles/roles.service';
import { EmailQueue } from 'src/infrastructure/queue/email.queue';
import { CreateUserDto } from '../dto/create-user.dto';
import { UserEntity } from '../entities/users.entity';
import { UsersRepository } from '../repositories/users.repository';
import { EmailVerificationService } from 'src/infrastructure/verification/email-verification.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly repository: UsersRepository,
    private readonly rolesService: RolesService,
    private readonly emailQueue: EmailQueue,
    private readonly emailVerificationService: EmailVerificationService,
  ) {}

  async create(bodyDto: CreateUserDto): Promise<number> {
    const date = new Date();
    const entity = new UserEntity();

    bodyDto.email = this.normalizeEmail(bodyDto.email);

    const userExists = await this.repository.findByEmail(bodyDto.email);

    if (userExists) {
      throw new ConflictException('E-mail já cadastrado.');
    }

    const role = await this.rolesService.findByName(ROLES.USER);

    bodyDto.password = await bcrypt.hash(bodyDto.password, 10);

    const user = new CreateUserDto(bodyDto).asEntity(date, entity);

    user.role = role;

    try {
      await this.repository.save(user);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === '23505'
      ) {
        throw new ConflictException('E-mail já cadastrado.');
      }

      throw error;
    }

    const code = this.emailVerificationService.generateCode();

    try {
      await this.emailVerificationService.saveCode(user.id, code);
      await this.emailQueue.addVerificationEmail(user.id, bodyDto.email, code);
    } catch (error) {
      await Promise.allSettled([
        this.emailVerificationService.deleteCode(user.id),
        this.repository.deleteById(user.id),
      ]);
      throw error;
    }

    return user.id;
  }

  async update(user: UserEntity): Promise<void> {
    await this.repository.save(user);
  }

  async findById(id: number): Promise<UserEntity> {
    const user = await this.repository.findById(id);

    if (!user) {
      throw new NotFoundException('Usuário não encontrado.');
    }

    return user;
  }

  async findByIdOrNull(id: number): Promise<UserEntity | null> {
    return this.repository.findById(id);
  }

  async findByIdForAuthentication(id: number): Promise<UserEntity | null> {
    return this.repository.findByIdWithPassword(id);
  }

  async findAll(
    page: number,
    limit: number,
  ): Promise<{ users: UserEntity[]; total: number }> {
    const [users, total] = await this.repository.findAll(page, limit);

    return { users, total };
  }

  async deleteById(id: number): Promise<void> {
    await this.findById(id);

    await this.repository.deleteById(id);
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    return this.repository.findByEmail(this.normalizeEmail(email));
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }
}
