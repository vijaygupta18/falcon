#!/usr/bin/env node
import { Command } from 'commander';
import { runFile, runCollection } from './run';
import { promises as fs } from 'node:fs';
import { resolve } from 'node:path';

const program = new Command();
program
  .name('falcon')
  .description('Falcon CLI — run collections headlessly (Newman-compatible).')
  .version('0.0.0');

program
  .command('run')
  .description('Run a Falcon collection from API or local file.')
  .argument('<collection>', 'Collection ID (with --api-key) or path to exported JSON/YAML file.')
  .option('-e, --env <id-or-file>', 'Environment ID or path to local env JSON.')
  .option('-d, --data <file>', 'CSV or JSON data file for iterations.')
  .option('-n, --iteration-count <n>', 'How many times to run', (v) => parseInt(v, 10), 1)
  .option('--delay-ms <ms>', 'Delay between requests', (v) => parseInt(v, 10), 0)
  .option('--api-url <url>', 'Falcon API base URL', process.env.FALCON_API_URL ?? 'http://localhost:3000')
  .option('--api-key <key>', 'Falcon API key', process.env.FALCON_API_KEY)
  .option('--bail', 'Stop on first failure')
  .option('--reporter <name>', 'Reporter (cli|json|junit)', 'cli')
  .option('--reporter-out <path>', 'Output file for non-cli reporters')
  .action(async (target: string, opts) => {
    const isFile = await isLocalFile(target);
    const result = isFile
      ? await runFile({ ...opts, file: resolve(target) })
      : await runCollection({ ...opts, collectionId: target });

    const totalRequests = result.results.length;
    const failedRequests = result.results.filter((r) => r.error || r.status === 0).length;
    const totalTests = result.results.reduce((n, r) => n + r.tests.length, 0);
    const failedTests = result.results.reduce(
      (n, r) => n + r.tests.filter((t) => !t.passed).length,
      0,
    );

    if (opts.reporter === 'json') {
      const out = JSON.stringify(result, null, 2);
      if (opts.reporterOut) await fs.writeFile(opts.reporterOut, out);
      else process.stdout.write(out + '\n');
    } else if (opts.reporter === 'junit') {
      const xml = junitXml(result.results);
      if (opts.reporterOut) await fs.writeFile(opts.reporterOut, xml);
      else process.stdout.write(xml + '\n');
    }

    process.stdout.write(
      `\n${totalRequests - failedRequests}/${totalRequests} requests passed, ${
        totalTests - failedTests
      }/${totalTests} tests passed.\n`,
    );

    process.exit(failedRequests > 0 || failedTests > 0 ? 1 : 0);
  });

program
  .command('login')
  .description('Save an API key for future runs.')
  .argument('<key>')
  .action(async (key: string) => {
    const path = resolve(process.env.HOME ?? '.', '.falconrc');
    await fs.writeFile(path, `FALCON_API_KEY=${key}\n`);
    process.stdout.write(`Saved API key to ${path}\n`);
  });

program.parseAsync(process.argv);

async function isLocalFile(path: string) {
  try {
    const stat = await fs.stat(resolve(path));
    return stat.isFile();
  } catch {
    return false;
  }
}

function junitXml(results: any[]): string {
  const tests = results.flatMap((r) => r.tests.map((t: any) => ({ ...t, request: r.name })));
  const failures = tests.filter((t) => !t.passed);
  const xml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<testsuite tests="${tests.length}" failures="${failures.length}">`,
    ...tests.map((t) =>
      t.passed
        ? `  <testcase classname="${t.request}" name="${escapeXml(t.name)}"/>`
        : `  <testcase classname="${t.request}" name="${escapeXml(t.name)}"><failure>${escapeXml(
            t.error ?? '',
          )}</failure></testcase>`,
    ),
    `</testsuite>`,
  ];
  return xml.join('\n');
}

function escapeXml(s: string): string {
  return s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c] ?? c));
}
