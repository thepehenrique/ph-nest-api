import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { UserEntity } from '../entities/users.entity';
import { MaxPasswordBytes } from '../../../common/validators/max-password-bytes.decorator';

export class CreateUserDto {
  @ApiProperty({
    description: 'Nome do usuário',
    maxLength: 255,
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  name: string;

  @ApiProperty({
    description: 'E-mail do usuário',
    maxLength: 255,
  })
  @IsNotEmpty()
  @IsEmail()
  @MaxLength(255)
  email: string;

  @ApiProperty({
    description: 'Senha do usuário, com até 72 bytes em UTF-8',
    minLength: 8,
    maxLength: 72,
  })
  @IsNotEmpty()
  @IsString()
  @MinLength(8)
  @MaxPasswordBytes()
  password: string;

  constructor(init?: Partial<CreateUserDto>) {
    Object.assign(this, init);
  }

  asEntity(date: Date, entityRef: UserEntity): UserEntity {
    const entity = entityRef;

    if (!entity.id) {
      entity.createdAt = date;
      entity.isActive = true;
    }

    entity.updatedAt = date;

    Object.assign(entity, {
      ...this,
    });

    return entity;
  }
}
