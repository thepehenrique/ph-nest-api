import { validate } from 'class-validator';
import { MaxPasswordBytes } from './max-password-bytes.decorator';

class PasswordInput {
  @MaxPasswordBytes()
  password: string;
}

describe('MaxPasswordBytes', () => {
  it('enforces the bcrypt byte limit for ASCII and multibyte passwords', async () => {
    const input = new PasswordInput();
    input.password = 'a'.repeat(72);
    expect(await validate(input)).toHaveLength(0);
    input.password = 'a'.repeat(73);
    expect(await validate(input)).toHaveLength(1);
    input.password = 'é'.repeat(37);
    expect(await validate(input)).toHaveLength(1);
  });
});
