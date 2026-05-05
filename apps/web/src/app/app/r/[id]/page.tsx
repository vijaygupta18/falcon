import { notFound } from 'next/navigation';
import { getRequest, listCollections } from '@/app/actions/collections';
import { RequestEditor } from '@/components/request/editor';

export default async function RequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const r = await getRequest(id);
  if (!r) notFound();
  const collections = await listCollections();

  return (
    <RequestEditor
      collections={collections.map((c) => ({ id: c.id, name: c.name })) as any}
      initial={{
        id: r.id,
        collectionId: r.collectionId,
        folderId: r.folderId,
        name: r.name,
        method: r.method,
        url: r.url,
        params: (r.params as any) ?? [],
        headers: (r.headers as any) ?? [],
        body: (r.body as any) ?? { kind: 'NONE' },
        auth: (r.authConfig as any) ?? { type: 'NONE' },
        preRequestScript: r.preRequestScript ?? '',
        testScript: r.testScript ?? '',
      }}
    />
  );
}
