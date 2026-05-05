import NextAuth, { type DefaultSession } from 'next-auth';
import Google from 'next-auth/providers/google';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { db } from '@falcon/db';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
    } & DefaultSession['user'];
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
      allowDangerousEmailAccountLinking: true,
    }),
  ],
  session: { strategy: 'database' },
  pages: { signIn: '/login' },
  callbacks: {
    session({ session, user }) {
      if (session.user && user?.id) session.user.id = user.id;
      return session;
    },
  },
  events: {
    async createUser({ user }) {
      // Auto-provision a default org + workspace for first-time users.
      if (!user.id || !user.email) return;
      const slug = (user.email.split('@')[0] ?? 'user').toLowerCase().replace(/[^a-z0-9]/g, '-');
      const orgSlug = `${slug}-${Math.random().toString(36).slice(2, 7)}`;
      await db.organization.create({
        data: {
          name: user.name ?? `${user.email}'s org`,
          slug: orgSlug,
          members: {
            create: { userId: user.id, role: 'OWNER' },
          },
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
    },
  },
});

export const { GET, POST } = handlers;
