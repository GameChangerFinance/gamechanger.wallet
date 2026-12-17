import { Worker } from 'node:worker_threads';
import handler from './index.mjs';
import limits from './config.mjs';
import workerSource from './.generated/portable-worker.mjs';

const workerUrl = new URL(workerSource);
let active = 0;

async function runGc(job) {
  if (active >= limits.concurrentExecutions) throw Error('Authoring is busy. Retry shortly.');
  active++;
  let worker;
  let timer;
  try {
    worker = new Worker(workerUrl, {
      workerData: job,
      env: {},
      execArgv: [],
      resourceLimits: { maxOldGenerationSizeMb: 96 },
    });
    const { ok, result } = await new Promise((resolve, reject) => {
      worker.once('message', resolve);
      worker.once('error', () => reject(Error('The authoring worker failed.')));
      worker.once('exit', () => reject(Error('The authoring worker exited before responding.')));
      timer = setTimeout(() => reject(Error('The authoring operation timed out.')), limits.executionMs);
    });
    if (!ok) throw Error(result.error);
    return result;
  } finally {
    clearTimeout(timer);
    try {
      await worker?.terminate();
    } finally {
      active--;
    }
  }
}

export default function handleMcp(request, context) {
  return handler.fetch(request, { GC_RUNNER: runGc }, context);
}
