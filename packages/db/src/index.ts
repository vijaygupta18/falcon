import { PrismaClient } from '@prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var __falconPrisma: PrismaClient | undefined;
}

export const db: PrismaClient =
  global.__falconPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'production' ? ['error'] : ['warn', 'error'],
  });

if (process.env.NODE_ENV !== 'production') global.__falconPrisma = db;

export * from '@prisma/client';
