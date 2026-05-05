import type { RequestDescriptor } from '@falcon/types';
import { curl } from './generators/curl.js';
import { httpie } from './generators/httpie.js';
import { wget } from './generators/wget.js';
import { nodeFetch } from './generators/node-fetch.js';
import { nodeAxios } from './generators/node-axios.js';
import { pythonRequests } from './generators/python-requests.js';
import { pythonHttpx } from './generators/python-httpx.js';
import { goNetHttp } from './generators/go-net-http.js';
import { rustReqwest } from './generators/rust-reqwest.js';
import { javaOkHttp } from './generators/java-okhttp.js';
import { csharpHttpClient } from './generators/csharp-httpclient.js';
import { phpGuzzle } from './generators/php-guzzle.js';
import { rubyNetHttp } from './generators/ruby-net-http.js';
import { swiftUrlSession } from './generators/swift-urlsession.js';
import { kotlinOkHttp } from './generators/kotlin-okhttp.js';
import { dartHttp } from './generators/dart-http.js';
import { shellAjax } from './generators/shell-ajax.js';
import { powershell } from './generators/powershell.js';

export interface Generator {
  id: string;
  label: string;
  language: string;
  generate(req: RequestDescriptor): string;
}

export const GENERATORS: Generator[] = [
  curl, httpie, wget,
  nodeFetch, nodeAxios,
  pythonRequests, pythonHttpx,
  goNetHttp, rustReqwest,
  javaOkHttp, csharpHttpClient,
  phpGuzzle, rubyNetHttp,
  swiftUrlSession, kotlinOkHttp, dartHttp,
  shellAjax, powershell,
];

export function getGenerator(id: string): Generator | undefined {
  return GENERATORS.find((g) => g.id === id);
}

export function generate(id: string, req: RequestDescriptor): string {
  const g = getGenerator(id);
  if (!g) throw new Error(`Unknown generator: ${id}`);
  return g.generate(req);
}

export type { RequestDescriptor };
