import { listCookieJars } from '@/app/actions/cookies';
import { CookiesView } from './view';

export default async function CookiesPage() {
  const jars = await listCookieJars();
  return (
    <CookiesView
      jars={jars.map((j) => ({
        id: j.id,
        domain: j.domain,
        cookies: (j.cookies as any[]) ?? [],
        updatedAt: j.updatedAt.toISOString(),
      }))}
    />
  );
}
