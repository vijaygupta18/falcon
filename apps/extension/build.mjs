import { build } from 'esbuild';
import { mkdirSync, copyFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const out = join(__dirname, 'dist');
if (existsSync(out)) rmSync(out, { recursive: true });
mkdirSync(out, { recursive: true });

await build({
  entryPoints: [join(__dirname, 'src/background.ts'), join(__dirname, 'src/popup.ts')],
  bundle: true,
  format: 'iife',
  target: 'chrome120',
  outdir: out,
  outExtension: { '.js': '.js' },
  platform: 'browser',
  loader: { '.html': 'copy' },
});

// Copy manifest + popup HTML.
copyFileSync(join(__dirname, 'manifest.json'), join(out, 'manifest.json'));
copyFileSync(join(__dirname, 'src/popup.html'), join(out, 'popup.html'));

console.log('Extension built → apps/extension/dist  (load unpacked in Chrome)');
