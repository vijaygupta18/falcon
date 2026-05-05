import { z } from 'zod';

const Env = z.object({
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  AUTH_SECRET: z.string().min(32),
  AUTH_URL: z.string().url().optional(),
  AUTH_GOOGLE_ID: z.string().default(''),
  AUTH_GOOGLE_SECRET: z.string().default(''),
  EMAIL_FROM: z.string().default('Falcon <noreply@falcon.local>'),
  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().default(1025),
  VAULT_KEY: z.string().optional(),
  PROXY_URL: z.string().url().default('http://localhost:3001'),
  COLLAB_URL: z.string().default('ws://localhost:3002'),
  MOCK_BASE_DOMAIN: z.string().default('mock.falcon.local'),
  ANTHROPIC_API_KEY: z.string().optional(),
});

export const env = Env.parse(process.env);
export type Env = z.infer<typeof Env>;
