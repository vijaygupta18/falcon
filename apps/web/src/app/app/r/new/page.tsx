import { listCollections } from '@/app/actions/collections';
import { RequestEditor } from '@/components/request/editor';

export default async function NewRequestPage({
  searchParams,
}: {
  searchParams: Promise<{ collectionId?: string; folderId?: string }>;
}) {
  const sp = await searchParams;
  const collections = await listCollections();
  return (
    <RequestEditor
      collections={collections.map((c) => ({ id: c.id, name: c.name })) as any}
      initial={{
        name: 'Untitled request',
        collectionId: sp.collectionId,
        folderId: sp.folderId,
      }}
    />
  );
}
