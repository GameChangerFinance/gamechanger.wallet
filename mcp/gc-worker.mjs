import gc from './.generated/gc/gc-library.mjs';
import { executeGc } from './gc-operation.mjs';

const pendingValidators = new WeakMap();
let qr;

export async function runGc(job) {
  if (job.operation === 'encode.qr' || job.operation === 'encodings.qr.encoder') {
    await (qr ??= import('./.generated/gc/qr-runtime.mjs').then(({ configure }) => configure(gc)));
  }
  const validation = job.options.build ?? job.options;
  const checksSchema = job.operation === 'validate.file' ||
    ((job.operation === 'build.file' || job.options.build) && validation.doValidate !== false);
  const schema = checksSchema ? validation.useSchema : undefined;
  if (schema && job.schemaVariant) {
    if (!pendingValidators.has(schema)) {
      const validators = job.schemaVariant === 'min'
        ? import('./.generated/gc/validators-min.mjs') : import('./.generated/gc/validators-full.mjs');
      pendingValidators.set(schema, validators.then(({ default: validators }) => {
        gc.utils.registerStandaloneValidators(schema, validators);
      }));
    }
    await pendingValidators.get(schema);
  }
  return executeGc(job, gc);
}
