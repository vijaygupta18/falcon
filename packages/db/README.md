# @falcon/db

Prisma schema + client for Falcon.

## Usage

```bash
# from repo root
pnpm db:generate    # generate prisma client
pnpm db:migrate     # apply migrations (dev)
pnpm db:seed        # seed demo user/org/workspace
pnpm db:studio      # open prisma studio
```

## Singleton

```ts
import { db } from '@falcon/db';

const user = await db.user.findUnique({ where: { email } });
```
