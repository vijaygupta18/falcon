import { db } from '@falcon/db';
import { getActiveWorkspace } from '@/lib/workspace';
import { FileCode2 } from 'lucide-react';

export default async function ApisPage() {
  const { workspace } = await getActiveWorkspace();
  const specs = await db.apiSpec.findMany({
    where: { workspaceId: workspace.id },
    orderBy: { updatedAt: 'desc' },
  });

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="border-b px-4 py-3">
        <h1 className="text-sm font-semibold">API specs</h1>
        <p className="text-xs text-muted-foreground">
          OpenAPI / AsyncAPI / Protobuf / WSDL / GraphQL SDL. Two-way collection sync.
        </p>
      </div>
      {specs.length === 0 ? (
        <div className="grid flex-1 place-items-center text-center text-sm text-muted-foreground">
          <div>
            <FileCode2 className="mx-auto mb-2 size-8 opacity-50" />
            <div>No specs yet.</div>
            <div className="mt-1 text-xs">
              Drop an OpenAPI YAML/JSON via the sidebar's <span className="font-medium text-foreground">Import</span> button — collection is auto-generated.
            </div>
          </div>
        </div>
      ) : (
        <ul className="flex-1 overflow-auto text-xs">
          {specs.map((s) => (
            <li key={s.id} className="grid grid-cols-[1fr_80px_120px] items-center gap-3 border-b px-4 py-3">
              <div>
                <div className="font-medium">{s.name}</div>
                <div className="font-mono text-[10px] text-muted-foreground">{s.type} · {s.version}</div>
              </div>
              <span className="text-muted-foreground">{s.type}</span>
              <span className="text-muted-foreground">
                {new Date(s.updatedAt).toLocaleDateString()}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
