process.env.NODE_ENV = 'test';
process.env.DATABASE_SUPABASE ??=
  'postgresql://postgres:postgres@localhost:5432/ph_nest_api_test';
process.env.DATABASE_SSL ??= 'false';
process.env.DATABASE_SYNCHRONIZE ??= 'false';
process.env.JWT_SECRET ??= 'e2e-secret-with-at-least-32-characters';
process.env.JWT_EXPIRES_IN ??= '15m';
process.env.REDIS_HOST ??= 'localhost';
process.env.REDIS_PORT ??= '6379';
process.env.SMTP_HOST ??= 'localhost';
process.env.SMTP_PORT ??= '1025';
process.env.SMTP_SECURE ??= 'false';
process.env.SMTP_USER ??= 'e2e';
process.env.SMTP_PASSWORD ??= 'e2e';
process.env.SMTP_FROM ??= 'noreply@example.com';
