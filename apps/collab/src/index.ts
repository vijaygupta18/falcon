import { Server } from '@hocuspocus/server';
import { Database } from '@hocuspocus/extension-database';
import { db } from '@falcon/db';

/**
 * Falcon collab server. Each editable entity gets its own Yjs doc:
 *   request:<id>   — request URL, headers, body, scripts
 *   env:<id>       — environment variables
 *   script:<owner-type>:<owner-id>
 *
 * Persistence: docs are persisted to Postgres via @hocuspocus/extension-database
 * using a small `collab_doc` table managed here (CREATE TABLE IF NOT EXISTS at boot).
 */

await db.$executeRawUnsafe(`
  CREATE TABLE IF NOT EXISTS "collab_doc" (
    "name"       TEXT PRIMARY KEY,
    "data"       BYTEA NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now()
  );
`);

const server = Server.configure({
  port: Number(process.env.PORT ?? 3002),
  extensions: [
    new Database({
      fetch: async ({ documentName }) => {
        const rows = (await db.$queryRawUnsafe(
          `SELECT data FROM "collab_doc" WHERE "name" = $1`,
          documentName,
        )) as Array<{ data: Buffer }>;
        return rows[0]?.data ?? null;
      },
      store: async ({ documentName, state }) => {
        await db.$executeRawUnsafe(
          `INSERT INTO "collab_doc"("name","data","updated_at") VALUES ($1, $2, now())
           ON CONFLICT ("name") DO UPDATE SET "data" = EXCLUDED.data, "updated_at" = now()`,
          documentName,
          state,
        );
      },
    }),
  ],
  // TODO production: validate JWT in `onAuthenticate` and check workspace membership.
  async onAuthenticate({ token }) {
    if (process.env.COLLAB_REQUIRE_AUTH === '1' && !token) {
      throw new Error('Auth required');
    }
    return { userId: token || 'anon' };
  },
});

await server.listen();
// eslint-disable-next-line no-console
console.log(`Falcon collab listening on :${process.env.PORT ?? 3002}`);
