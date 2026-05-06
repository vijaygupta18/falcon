'use client';

const TYPES = [
  ['NONE', 'No Auth'],
  ['INHERIT', 'Inherit from parent'],
  ['API_KEY', 'API Key'],
  ['BEARER', 'Bearer token'],
  ['BASIC', 'Basic auth'],
  ['DIGEST', 'Digest'],
  ['OAUTH1', 'OAuth 1.0'],
  ['OAUTH2', 'OAuth 2.0'],
  ['HAWK', 'Hawk'],
  ['AWS_SIG_V4', 'AWS Signature v4'],
  ['NTLM', 'NTLM'],
  ['AKAMAI', 'Akamai EdgeGrid'],
  ['ASAP', 'ASAP (Atlassian)'],
] as const;

export function AuthTab({ value, onChange }: { value: any; onChange: (v: any) => void }) {
  const t = (value?.type ?? 'NONE') as string;
  return (
    <div className="flex h-full">
      <ul className="w-56 border-r p-1 text-xs">
        {TYPES.map(([id, label]) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => onChange({ type: id })}
              className={
                'w-full rounded px-2 py-1.5 text-left transition hover:bg-muted ' +
                (t === id ? 'bg-muted font-medium' : 'text-muted-foreground')
              }
            >
              {label}
            </button>
          </li>
        ))}
      </ul>
      <div className="flex-1 p-4 text-xs">
        {t === 'NONE' && (
          <p className="text-muted-foreground">
            No authentication will be sent with this request.
          </p>
        )}
        {t === 'BEARER' && (
          <Field label="Token">
            <input
              value={value.token ?? ''}
              onChange={(e) => onChange({ ...value, token: e.target.value })}
              placeholder="eyJhbGciOi…"
              className="w-full rounded border bg-transparent px-2 py-1.5 font-mono outline-none"
            />
          </Field>
        )}
        {t === 'BASIC' && (
          <div className="space-y-3">
            <Field label="Username">
              <input
                value={value.username ?? ''}
                onChange={(e) => onChange({ ...value, username: e.target.value })}
                className="w-full rounded border bg-transparent px-2 py-1.5 outline-none"
              />
            </Field>
            <Field label="Password">
              <input
                type="password"
                value={value.password ?? ''}
                onChange={(e) => onChange({ ...value, password: e.target.value })}
                className="w-full rounded border bg-transparent px-2 py-1.5 outline-none"
              />
            </Field>
          </div>
        )}
        {t === 'API_KEY' && (
          <div className="space-y-3">
            <Field label="Key">
              <input
                value={value.key ?? ''}
                onChange={(e) => onChange({ ...value, key: e.target.value, in: value.in ?? 'header' })}
                className="w-full rounded border bg-transparent px-2 py-1.5 outline-none"
              />
            </Field>
            <Field label="Value">
              <input
                value={value.value ?? ''}
                onChange={(e) => onChange({ ...value, value: e.target.value, in: value.in ?? 'header' })}
                className="w-full rounded border bg-transparent px-2 py-1.5 font-mono outline-none"
              />
            </Field>
            <Field label="Add to">
              <select
                value={value.in ?? 'header'}
                onChange={(e) => onChange({ ...value, in: e.target.value })}
                className="w-full rounded border bg-transparent px-2 py-1.5 outline-none"
              >
                <option value="header">Header</option>
                <option value="query">Query param</option>
              </select>
            </Field>
          </div>
        )}
        {t === 'AWS_SIG_V4' && (
          <div className="space-y-3">
            <Field label="Access key">
              <input
                value={value.accessKey ?? ''}
                onChange={(e) => onChange({ ...value, accessKey: e.target.value })}
                className="w-full rounded border bg-transparent px-2 py-1.5 font-mono outline-none"
              />
            </Field>
            <Field label="Secret key">
              <input
                type="password"
                value={value.secretKey ?? ''}
                onChange={(e) => onChange({ ...value, secretKey: e.target.value })}
                className="w-full rounded border bg-transparent px-2 py-1.5 font-mono outline-none"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Region">
                <input
                  value={value.region ?? ''}
                  onChange={(e) => onChange({ ...value, region: e.target.value })}
                  placeholder="us-east-1"
                  className="w-full rounded border bg-transparent px-2 py-1.5 font-mono outline-none"
                />
              </Field>
              <Field label="Service">
                <input
                  value={value.service ?? ''}
                  onChange={(e) => onChange({ ...value, service: e.target.value })}
                  placeholder="s3"
                  className="w-full rounded border bg-transparent px-2 py-1.5 font-mono outline-none"
                />
              </Field>
            </div>
          </div>
        )}
        {t === 'OAUTH2' && (
          <div className="space-y-3">
            <Field label="Auth URL">
              <input
                value={value.authUrl ?? ''}
                onChange={(e) => onChange({ ...value, authUrl: e.target.value })}
                placeholder="https://idp.example.com/oauth/authorize"
                className="w-full rounded border bg-transparent px-2 py-1.5 font-mono outline-none"
              />
            </Field>
            <Field label="Token URL">
              <input
                value={value.tokenUrl ?? ''}
                onChange={(e) => onChange({ ...value, tokenUrl: e.target.value })}
                placeholder="https://idp.example.com/oauth/token"
                className="w-full rounded border bg-transparent px-2 py-1.5 font-mono outline-none"
              />
            </Field>
            <Field label="Client ID">
              <input
                value={value.clientId ?? ''}
                onChange={(e) => onChange({ ...value, clientId: e.target.value })}
                className="w-full rounded border bg-transparent px-2 py-1.5 font-mono outline-none"
              />
            </Field>
            <Field label="Scope">
              <input
                value={value.scope ?? ''}
                onChange={(e) => onChange({ ...value, scope: e.target.value })}
                placeholder="openid profile email"
                className="w-full rounded border bg-transparent px-2 py-1.5 font-mono outline-none"
              />
            </Field>
            <a
              href={`/api/oauth2/start?authUrl=${encodeURIComponent(value.authUrl ?? '')}&tokenUrl=${encodeURIComponent(value.tokenUrl ?? '')}&clientId=${encodeURIComponent(value.clientId ?? '')}&scope=${encodeURIComponent(value.scope ?? '')}`}
              className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition hover:opacity-90"
            >
              Authorize via redirect
            </a>
            <p className="text-[10px] text-muted-foreground">
              Stores the access token in <code>{'{{AUTH_ACCESS_TOKEN}}'}</code> on the active environment. Use it as <code>Bearer {'{{AUTH_ACCESS_TOKEN}}'}</code>.
            </p>
          </div>
        )}
        {!['NONE', 'BEARER', 'BASIC', 'API_KEY', 'AWS_SIG_V4', 'OAUTH2'].includes(t) && (
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">
              {TYPES.find(([id]) => id === t)?.[1]}
            </span>{' '}
            — proxy executor implements the signing; UI for this type ships next pass.
          </p>
        )}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  );
}
