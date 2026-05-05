import type { RequestDescriptor } from '@falcon/types';
import { curl } from './generators/curl';
import { httpie } from './generators/httpie';
import { wget } from './generators/wget';
import { nodeFetch } from './generators/node-fetch';
import { nodeAxios } from './generators/node-axios';
import { pythonRequests } from './generators/python-requests';
import { pythonHttpx } from './generators/python-httpx';
import { goNetHttp } from './generators/go-net-http';
import { rustReqwest } from './generators/rust-reqwest';
import { javaOkHttp } from './generators/java-okhttp';
import { csharpHttpClient } from './generators/csharp-httpclient';
import { phpGuzzle } from './generators/php-guzzle';
import { rubyNetHttp } from './generators/ruby-net-http';
import { swiftUrlSession } from './generators/swift-urlsession';
import { kotlinOkHttp } from './generators/kotlin-okhttp';
import { dartHttp } from './generators/dart-http';
import { shellAjax } from './generators/shell-ajax';
import { powershell } from './generators/powershell';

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
