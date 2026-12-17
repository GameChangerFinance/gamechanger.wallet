import fs from 'node:fs/promises';
import { build } from 'esbuild';
import toolchain from './.generated/toolchain.json' with { type: 'json' };

const modules = {
  ...toolchain.modules,
  'qr.wasm': `export default Uint8Array.from(atob(${JSON.stringify(toolchain.qrWasm)}), c => c.charCodeAt(0));`,
};

const { outputFiles: [worker] } = await build({
  stdin: { contents: `
    import { parentPort, workerData } from 'node:worker_threads';
    import worker from './gc-worker.mjs';
    Object.defineProperty(globalThis, 'fetch', { value() { throw Error('Outbound requests are disabled.'); } });
    const response = await worker.fetch(new Request('https://gc.internal/execute', {
      method: 'POST', body: JSON.stringify(workerData),
    }));
    parentPort.postMessage({ ok: response.ok, result: await response.json() });
  ` },
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  write: false,
  plugins: [{
    name: 'gc-snapshot',
    setup(builder) {
      builder.onResolve({ filter: /^\.\// }, ({ path }) => {
        const name = path.slice(2);
        if (Object.hasOwn(modules, name)) return { path: name, namespace: 'gc-snapshot' };
      });
      builder.onLoad({ filter: /.*/, namespace: 'gc-snapshot' }, ({ path }) => ({
        contents: modules[path], loader: 'js',
      }));
    },
  }],
});

const url = 'data:text/javascript;base64,' + Buffer.from(worker.contents).toString('base64');
await fs.writeFile(new URL('./.generated/portable-worker.mjs', import.meta.url), 'export default ' + JSON.stringify(url) + ';\n');
