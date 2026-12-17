import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const { outputFiles: [worker] } = await build({
  stdin: {
    contents: `
      import { parentPort, workerData } from 'node:worker_threads';
      import { runGc } from './gc-worker.mjs';
      Object.defineProperty(globalThis, 'fetch', { value() { throw Error('Outbound requests are disabled.'); } });
      try {
        parentPort.postMessage({ ok: true, result: await runGc(workerData) });
      } catch (error) {
        parentPort.postMessage({ ok: false, result: { error: String(error?.message ?? 'GC operation failed.').slice(0, 400) } });
      }
    `,
    resolveDir: fileURLToPath(new URL('.', import.meta.url)),
  },
  loader: { '.wasm': 'binary' },
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  write: false,
});

const url = 'data:text/javascript;base64,' + Buffer.from(worker.contents).toString('base64');
await fs.writeFile(new URL('./.generated/portable-worker.mjs', import.meta.url), 'export default ' + JSON.stringify(url) + ';\n');
