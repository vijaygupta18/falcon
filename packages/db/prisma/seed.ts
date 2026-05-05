import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === 'production') {
    console.log('Seed skipped in production.');
    return;
  }
  const email = 'demo@falcon.local';
  const user = await db.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: 'Demo User',
    },
  });

  const org = await db.organization.upsert({
    where: { slug: 'demo' },
    update: {},
    create: {
      name: 'Demo Org',
      slug: 'demo',
      members: {
        create: { userId: user.id, role: 'OWNER' },
      },
    },
  });

  const ws = await db.workspace.upsert({
    where: { orgId_slug: { orgId: org.id, slug: 'personal' } },
    update: {},
    create: {
      orgId: org.id,
      name: 'Personal',
      slug: 'personal',
      visibility: 'PRIVATE',
      members: { create: { userId: user.id, role: 'OWNER' } },
      globals: { create: { vars: {} } },
    },
  });

  console.log(`Seeded user ${user.email}, org ${org.slug}, workspace ${ws.slug}.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
