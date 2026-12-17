import gc from './gc-library.mjs';
import { executeGc } from './gc-operation.mjs';

export default {
  async fetch(request) {
    const job = await request.json();
    try {
      if (gc.utils.configureHeadlessQR && (job.operation === 'encode.qr' || job.operation === 'encodings.qr.encoder')) {
        const { configure } = await import('./qr-runtime.mjs');
        await configure(gc);
      }
      const validation = job.options.build ?? job.options;
      const checksSchema = job.operation === 'validate.file' ||
        ((job.operation === 'build.file' || job.options.build) && validation.doValidate !== false);
      const schema = checksSchema ? validation.useSchema : undefined;
      if (schema && job.schemaVariant && gc.utils.registerStandaloneValidators) {
        const { default: validators } = job.schemaVariant === 'min'
          ? await import('./validators-min.mjs') : await import('./validators-full.mjs');
        gc.utils.registerStandaloneValidators(schema, validators);
      }
      return Response.json(await executeGc(job, gc));
    } catch (error) {
      return Response.json({ error: String(error?.message ?? 'GC operation failed.').slice(0, 400) }, { status: 422 });
    }
  },
};
