import { NextResponse } from 'next/server';
import { db } from '@falcon/db';
import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';

/**
 * DEV-ONLY: signs you in as demo@falcon.local without going through Google.
 * Disabled in production.
 */
export async function GET() {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'disabled' }, { status: 403 });
  }
  let user = await db.user.findUnique({ where: { email: 'demo@falcon.local' } });
  if (!user) {
    user = await db.user.create({
      data: { email: 'demo@falcon.local', name: 'Demo User' },
    });
  }
  // Ensure a default org+workspace exist for the demo user.
  const orgMember = await db.orgMember.findFirst({ where: { userId: user.id } });
  if (!orgMember) {
    await db.organization.create({
      data: {
        name: 'Demo Org',
        slug: `demo-${randomBytes(3).toString('hex')}`,
        members: { create: { userId: user.id, role: 'OWNER' } },
        workspaces: {
          create: {
            name: 'Personal',
            slug: 'personal',
            visibility: 'PRIVATE',
            members: { create: { userId: user.id, role: 'OWNER' } },
            globals: { create: { vars: {} } },
          },
        },
      },
    });
  }

  const sessionToken = randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await db.session.create({ data: { sessionToken, userId: user.id, expires } });

  const jar = await cookies();
  jar.set('authjs.session-token', sessionToken, {
    expires,
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
  });

  return NextResponse.redirect(new URL('/app/r/new', process.env.AUTH_URL ?? 'http://localhost:3000'));
}
