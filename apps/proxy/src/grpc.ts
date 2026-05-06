import { credentials, loadPackageDefinition, Metadata } from '@grpc/grpc-js';
import { loadSync } from '@grpc/proto-loader';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

interface GrpcRequest {
  protoSource: string;
  serviceName: string;
  methodName: string;
  endpoint: string;
  message: Record<string, unknown>;
  metadata?: Record<string, string>;
  insecure?: boolean;
}

/**
 * Execute a unary gRPC call. Browser uploads the .proto source as text;
 * we write it to a temp file, load with proto-loader, look up the
 * service+method, dial the endpoint, send the message, return reply.
 */
export async function executeGrpc(req: GrpcRequest): Promise<{
  ok: boolean;
  response?: unknown;
  error?: string;
  durationMs: number;
  metadata?: Record<string, string[]>;
}> {
  const t0 = Date.now();
  const dir = mkdtempSync(join(tmpdir(), 'falcon-grpc-'));
  const protoPath = join(dir, 'svc.proto');
  writeFileSync(protoPath, req.protoSource);

  const packageDefinition = loadSync(protoPath, {
    keepCase: true,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true,
  });
  const root = loadPackageDefinition(packageDefinition);

  // Walk the package tree to find the service.
  const service = findService(root, req.serviceName);
  if (!service) return { ok: false, error: `service ${req.serviceName} not found`, durationMs: Date.now() - t0 };

  const Client = service as any;
  const client = new Client(
    req.endpoint,
    req.insecure === false ? credentials.createSsl() : credentials.createInsecure(),
  );
  const fn = client[req.methodName];
  if (!fn) return { ok: false, error: `method ${req.methodName} not found`, durationMs: Date.now() - t0 };

  const md = new Metadata();
  for (const [k, v] of Object.entries(req.metadata ?? {})) md.set(k, v);

  return new Promise((resolve) => {
    fn.call(client, req.message, md, (err: any, response: any) => {
      if (err) {
        resolve({
          ok: false,
          error: `${err.code} ${err.details ?? err.message}`,
          durationMs: Date.now() - t0,
        });
      } else {
        resolve({ ok: true, response, durationMs: Date.now() - t0 });
      }
      try {
        client.close();
      } catch {
        /* ignore */
      }
    });
  });
}

function findService(root: any, fullName: string): unknown {
  const parts = fullName.split('.');
  let cur = root;
  for (const p of parts) {
    if (!cur || typeof cur !== 'object') return null;
    cur = cur[p];
  }
  return cur;
}

/** Parse a .proto and list services + methods for the UI. */
export function listProtoServices(source: string): Array<{ service: string; methods: string[] }> {
  const dir = mkdtempSync(join(tmpdir(), 'falcon-grpc-'));
  const protoPath = join(dir, 'svc.proto');
  writeFileSync(protoPath, source);
  const def = loadSync(protoPath, { keepCase: true });
  const out: Array<{ service: string; methods: string[] }> = [];
  for (const [name, item] of Object.entries(def)) {
    const anyItem = item as any;
    if (anyItem.format === 'Protocol Buffer 3 DescriptorProto') continue;
    if (typeof anyItem === 'object' && anyItem !== null) {
      // It's a service if it has methods
      const methods = Object.keys(anyItem).filter((k) => typeof anyItem[k]?.path === 'string');
      if (methods.length > 0) out.push({ service: name, methods });
    }
  }
  return out;
}
