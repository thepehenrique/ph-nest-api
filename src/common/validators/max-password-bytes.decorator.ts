import { registerDecorator, ValidationOptions } from 'class-validator';

/** bcrypt processes at most 72 bytes, regardless of character count. */
export function MaxPasswordBytes(
  options?: ValidationOptions,
): PropertyDecorator {
  return (target, propertyKey) => {
    registerDecorator({
      name: 'maxPasswordBytes',
      target: target.constructor,
      propertyName: String(propertyKey),
      options,
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= 72,
        defaultMessage: () => 'A senha deve ter no máximo 72 bytes em UTF-8.',
      },
    });
  };
}
