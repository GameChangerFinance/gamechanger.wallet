import { z } from 'zod';
import { parse, visit } from 'jsonc-parser';
import limits from './config.mjs';
import { bytes, schemaEntry, schemaGet, schemaSearch } from './schema-tools.mjs';
import { checkPathConflicts, pathParts } from './virtual-path.mjs';

const variant = z.enum(['min', 'full']).optional().describe('Use min for limited context (default); full includes the detailed schema.');
const input = z.string().min(1).max(limits.fileBytes);
const transportInput = z.string().min(1).max(limits.requestBytes);
const file = z.object({ text: z.string().max(4 * Math.ceil(limits.fileBytes / 3)), encoding: z.enum(['utf8', 'base64']).default('utf8'), mimeType: z.string().max(128).optional() });
const files = z.record(z.string().max(1024), file);
const network = z.enum(['mainnet', 'preprod']).default('preprod');
const encoding = z.enum(['gzip', 'base64url']).default('gzip');
const encodingOptions = z.strictObject({
  codecOptions: z.strictObject({ level: z.number().int().min(-1).max(9).optional() }).optional(),
}).optional();
const snippets = {
  'button': 'Generate an HTML button that opens the wallet intent. Return the markup for embedding in a page.',
  'html': 'Generate a standalone HTML page with an interactive form for a GameChanger dApp. Return the HTML source.',
  'html-zero': 'Generate dependency-free HTML for running a wallet intent. Return the HTML source.',
  'express': 'Generate JavaScript source for an Express integration example, including a wallet result callback.',
  'react': 'Generate a standalone HTML page that loads React from a CDN and renders a GameChanger dApp. Return the HTML source.',
};
const delivery = z.enum(['inline', 'file', 'base64']).optional().describe('Use file for an embedded MCP attachment or base64 for encoded bytes.');
const outputFields = {
  apiVersion: z.literal('2').default('2'),
  network, encoding,
  refAddress: z.string().regex(/^[a-zA-Z0-9_]{1,160}$/).optional(),
  disableNetworkRouter: z.boolean().optional(),
  urlPattern: z.string().max(4096).optional(),
};
const qrFields = {
  qrResultType: z.enum(['png', 'svg']).default('png'),
  template: z.enum(['boxed', 'printable']).optional(),
  styles: z.string().max(65536).optional(),
};

export function checkStructure(value) {
  const stack = [[value, 0]];
  let count = 0;
  while (stack.length) {
    const [node, depth] = stack.pop();
    if (depth > limits.inputDepth || ++count > limits.inputNodes) throw Error('The input is too deeply nested or has too many values.');
    if (!node || typeof node !== 'object') continue;
    for (const [key, child] of Object.entries(node)) {
      if (key === '__proto__' || (key === 'constructor' && child && typeof child === 'object' && Object.hasOwn(child, 'prototype'))) throw Error('Invalid object key.');
      stack.push([child, depth + 1]);
    }
  }
}

function checkSource(input, name, allowSyntaxError = false) {
  if (bytes(input) > limits.fileBytes) throw Error('The source exceeds the file size limit.');
  let depth = 0;
  let count = 0;
  const increment = () => {
    if (++count > limits.inputNodes || depth > limits.inputDepth) throw Error('The input is too deeply nested or has too many values.');
  };
  const enter = () => { depth++; increment(); };
  const leave = () => { depth--; };
  visit(input, {
    onObjectBegin: enter, onArrayBegin: enter, onObjectEnd: leave, onArrayEnd: leave,
    onLiteralValue: increment,
    onObjectProperty: key => { if (key === '__proto__') throw Error('Invalid object key.'); },
  });
  const errors = [];
  const value = parse(input, errors, { allowTrailingComma: true });
  if (errors.length || value === undefined) {
    if (allowSyntaxError) return;
    const offset = errors[0]?.offset ?? 0;
    const lines = input.slice(0, offset).split('\n');
    throw Error('Invalid JSONC in ' + name + ' at line ' + lines.length + ', column ' + (lines.at(-1).length + 1) + '.');
  }
  checkStructure(value);
  return value;
}

function checkFiles(project) {
  const names = Object.keys(project);
  if (names.length > limits.fileCount) throw Error('The project exceeds the file count limit.');
  checkPathConflicts(names);
  let size = 0;
  for (const entry of Object.values(project)) {
    if (entry.encoding === 'base64' && (entry.text.length % 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(entry.text))) throw Error('Invalid base64 file.');
    const length = entry.encoding === 'base64'
      ? entry.text.length / 4 * 3 - (entry.text.endsWith('==') ? 2 : Number(entry.text.endsWith('=')))
      : bytes(entry.text);
    if (length > limits.fileBytes || (size += length) > limits.projectBytes) throw Error('The file or project exceeds the size limit.');
  }
  return project;
}

function buildFiles(project) {
  checkFiles(project);
  for (const [name, entry] of Object.entries(project)) {
    if (/\.(?:jsonc?|gcscript)$/i.test(name)) {
      const source = entry.encoding === 'base64'
        ? new TextDecoder().decode(Uint8Array.from(atob(entry.text), char => char.charCodeAt(0)))
        : entry.text;
      checkSource(source, name);
    }
  }
  return project;
}

function outputOptions(options, placeholder = 'gcscript') {
  if (options.urlPattern) {
    const token = '{' + placeholder + '}';
    const sentinel = 'GC_SCRIPT_' + crypto.randomUUID();
    const url = new URL(options.urlPattern.replaceAll(token, sentinel));
    if (!options.urlPattern.includes(token) || !['https:', 'http:'].includes(url.protocol) || url.username || url.password ||
        /[<>"'&]/.test(url.hostname) || url.hostname.includes(sentinel.toLowerCase())) {
      throw Error('Use an HTTP(S) URL pattern with a ' + token + ' placeholder outside the host and no credentials.');
    }
    options.urlPattern = url.href.replaceAll(sentinel, token);
  }
  if (options.styles || options.qrCodeStyle) {
    const styles = options.qrCodeStyle ?? JSON.parse(options.styles);
    checkStructure(styles);
    if (!styles || Array.isArray(styles) || typeof styles !== 'object') throw Error('QR styles must be a JSON object.');
    for (const [key, value] of Object.entries(styles)) {
      if (['logo', 'backgroundImage'].includes(key)) {
        if (value === null || value === '') continue;
        if (typeof value !== 'string' || !/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(value)) {
          throw Error('Use an inline PNG for QR images.');
        }
        const png = atob(value.slice(22));
        const dimension = index => Array.from(png.slice(index, index + 4), char => char.charCodeAt(0)).reduce((size, byte) => size * 256 + byte, 0);
        if (png.slice(1, 4) !== 'PNG' || png.slice(12, 16) !== 'IHDR' ||
          [dimension(16), dimension(20)].some(size => size < 1 || size > limits.qrImageDimension)) {
          throw Error('The QR image must be a valid PNG within the supported dimensions.');
        }
        continue;
      }
      if (/(?:url|src|image|logo|fontfile)/i.test(key) && !/^(?:logoWidth|logoHeight|logoBackgroundColor|logoBackgroundTransparent)$/.test(key)) {
        throw Error('QR styles accept inline PNGs for logo and backgroundImage.');
      }
      if (value !== null && !['string', 'boolean', 'number'].includes(typeof value)) throw Error('QR style values must be scalar.');
      if (typeof value === 'string' && /(?:font|color|fill|stroke|style)/i.test(key) &&
          (/[;\\]/.test(value) || /url\s*\(/i.test(value))) throw Error('Use plain font and color values for QR styles.');
      if (/^(?:width|height|logoWidth|logoHeight|quietZone)$/i.test(key)) {
        const dimension = Number(value);
        if (!Number.isInteger(dimension) || dimension < (/^(?:width|height)$/i.test(key) ? 1 : 0) ||
            dimension > limits.qrImageDimension) throw Error('A QR style dimension is out of range.');
        styles[key] = dimension;
      } else if (typeof value === 'number' && (!Number.isFinite(value) || Math.abs(value) > limits.qrImageDimension)) {
        throw Error('A QR style number is out of range.');
      }
    }
    if (options.qrCodeStyle) options.qrCodeStyle = styles;
    else options.styles = JSON.stringify(styles);
    const quietZone = options.qrCodeStyle ? styles.quietZone ?? 0 : 65;
    if ([styles.width ?? (options.qrCodeStyle ? 256 : 1024), styles.height ?? (options.qrCodeStyle ? 256 : 1024)]
      .some(dimension => dimension + 2 * quietZone > limits.qrImageDimension)) {
      throw Error('The QR canvas including its margins exceeds the supported dimensions.');
    }
  }
  return options;
}

export function authoringTools(toolchain, execute) {
  const { schemas, gcVersion, studio } = toolchain;
  const operations = new Map();
  const add = (name, description, fields, handler, upstream) => operations.set(name, {
    description, inputSchema: fields, handler, upstream,
  });
  const gc = (method, options) => {
    const schema = options.useSchema ?? options.build?.useSchema;
    const schemaVariant = schema && (schema === schemas.min?.documents ? 'min' : 'full');
    return execute({ operation: method, options, schemaVariant, bounds: {
    projectBytes: limits.projectBytes, fileBytes: limits.fileBytes, fileCount: limits.fileCount,
    schemaFragmentBytes: limits.schemaFragmentBytes,
    } });
  };
  add('gcscript_schema_search', 'Search the bundled Wallet schema and return matching document names and JSON Pointers. Defaults to min; use the results with gcscript_schema_get.', {
    query: z.string().trim().min(1).max(256), variant, limit: z.number().int().min(1).max(limits.schemaMatches).optional(),
  }, args => schemaSearch(schemas, args));
  add('gcscript_schema_get', 'Read one bundled schema document or an exact JSON Pointer fragment. Defaults to min. Use a narrower pointer if the result is too large.', {
    document: z.string().min(1).max(128), pointer: z.string().max(1024).optional(), variant,
  }, args => schemaGet(schemas, args));
  add('gcscript_download_schema', 'Return the entire min or full schema snapshot in the MCP response. Defaults to min. Use gcscript_schema_get for a smaller result.', {
    variant,
  }, ({ variant }) => {
    const schema = schemaEntry(schemas, variant);
    return { variant: variant ?? 'min', source: schema.url, revision: schema.revision, documents: schema.documents };
  }, 'utils.downloadGCScriptSchema');
  add('gcscript_get_schema_def_of', 'Resolve a GC schema definition key to its schema fragment. Use gcscript_schema_get if you already have a document and JSON Pointer.', {
    definitionKey: z.string().min(1).max(512), variant,
  }, ({ definitionKey, variant }) => gc('utils.getSchemaDefOf', {
    input: definitionKey, useSchema: schemaEntry(schemas, variant).documents,
  }), 'utils.getSchemaDefOf');
  add('gcscript_build_file', 'Compile GCScript JSONC to strict JSON. Provide source text and optional virtual files for app:// imports. Defaults to full schema validation; returns the built JSON value.', {
    input, fileUri: z.string().max(1100).optional(), files: files.optional(), variant,
    schemaRootFile: z.string().regex(/^[\w.-]{1,128}$/).optional(),
    compactOutput: z.boolean().optional(), doValidate: z.boolean().optional(),
  }, ({ input: source, fileUri = 'app:///main.gcscript', files: project = {}, variant: selected, ...args }) => {
    if (!fileUri.startsWith('app:///')) throw Error('Use an absolute app:/// URI for the entry file.');
    pathParts(fileUri.slice(7));
    checkSource(source, fileUri);
    const useSchema = args.doValidate === false && !schemas?.[selected ?? 'full']
      ? undefined : schemaEntry(schemas, selected ?? 'full').documents;
    return gc('build.file', { ...args, input: source, fileUri, files: buildFiles(project), useSchema });
  }, 'build.file');
  add('gcscript_validate_file', 'Check strict GCScript JSON against the selected schema and return a diagnostic report. Defaults to full. Use gcscript_build_file for JSONC with comments or imports.', {
    input, fileUri: z.string().max(1100).optional(), variant,
    schemaRootFile: z.string().regex(/^[\w.-]{1,128}$/).optional(),
  }, ({ input: source, fileUri = 'app:///main.gcscript', variant: selected, schemaRootFile }) => {
    if (!fileUri.startsWith('app:///')) throw Error('Use an absolute app:/// URI for the input file.');
    pathParts(fileUri.slice(7));
    checkSource(source, fileUri, true);
    return gc('validate.file', { input: source, fileUri, schemaRootFile, useSchema: schemaEntry(schemas, selected ?? 'full').documents });
  }, 'validate.file');
  const projectFields = { files: files.optional(), fileUri: z.string().max(1100).optional(), variant, doValidate: z.boolean().optional() };
  const outputFromSource = (method, { input, files, fileUri, variant, doValidate, ...args }) => {
    let needsBuild = Boolean(files || fileUri);
    if (!needsBuild) {
      let parsed;
      try { parsed = JSON.parse(input); } catch { needsBuild = true; }
      if (!needsBuild) {
        if (bytes(input) > limits.fileBytes) throw Error('The source exceeds the file size limit.');
        checkStructure(parsed);
        const pending = [parsed];
        while (pending.length && !needsBuild) {
          const value = pending.pop();
          if (!value || typeof value !== 'object') continue;
          needsBuild = value.type === '$importAsData' || value.type === '$importAsScript';
          for (const child of Object.values(value)) pending.push(child);
        }
      }
    }
    if (!needsBuild) return gc(method, { ...outputOptions(args), input });
    const entry = fileUri ?? 'app:///main.gcscript';
    if (!entry.startsWith('app:///')) throw Error('Use an absolute app:/// URI for the entry file.');
    pathParts(entry.slice(7));
    checkSource(input, entry);
    return gc(method, { ...outputOptions(args), build: {
      input, fileUri: entry, files: buildFiles(files ?? {}), doValidate, useSchema: schemaEntry(schemas, variant ?? 'full').documents,
    } });
  };
  for (const method of ['url', 'qr']) {
    const upstream = 'encode.' + method;
    add('gcscript_encode_' + method, method === 'url'
      ? 'Generate a complete GameChanger Wallet UDC URL from strict JSON or a virtual JSONC project. Return the link for a user or app to open the wallet intent.'
      : 'Generate a GameChanger Wallet UDC QR from strict JSON or a virtual JSONC project. Defaults to a styled boxed PNG; choose printable or SVG as needed.', {
      input, ...projectFields, ...outputFields, ...(method === 'qr' ? { ...qrFields, delivery } : {}),
    }, args => outputFromSource(upstream, args), upstream);
  }
  for (const [format, description] of Object.entries(snippets)) {
    const upstream = 'snippet.' + format;
    add('gcscript_snippet_' + format.replaceAll('-', '_'), description, {
      input, ...projectFields, ...outputFields, ...qrFields, delivery, snippetArgs: z.strictObject({ title: z.string().max(256).optional(), description: z.string().max(1024).optional(), buttonText: z.string().max(256).optional() }).optional(),
    }, args => outputFromSource(upstream, args), upstream);
  }
  add('ide_output_url_query_params', 'Return only the query parameters of a GameChanger Wallet UDC URL as a parameters object. Use gcscript_encode_url for the complete wallet link.', {
    input, ...projectFields, ...outputFields,
  }, async args => {
    const { output } = await outputFromSource('encode.url', args);
    return { parameters: Object.fromEntries(new URL(output).searchParams) };
  });
  const codecs = {
    msg: {
      encoder: 'Encode strict JSON as a GC message with a format header that identifies the codec.',
      decoder: 'Decode a GC message with a format header and return its JSON value.',
    },
    gzip: {
      encoder: 'Compress strict JSON with gzip and return the encoded transport string.',
      decoder: 'Decode a GC gzip transport string and return its JSON value.',
    },
    base64url: {
      encoder: 'Encode strict JSON as Base64URL without a GC message header.',
      decoder: 'Decode a Base64URL transport string and return its JSON value.',
    },
  };
  for (const [codec, descriptions] of Object.entries(codecs)) {
    for (const method of ['encoder', 'decoder']) {
      const upstream = 'encodings.' + codec + '.' + method;
      add('gcscript_' + upstream.replace(/[.-]/g, '_'), descriptions[method], {
        input: method === 'encoder' ? input : transportInput,
        ...(codec === 'msg' ? { encoding: method === 'encoder' ? encoding : encoding.unwrap().optional(), encodingOptions } : {}),
        ...(codec === 'gzip' && method === 'encoder' ? { codecOptions: encodingOptions.unwrap().shape.codecOptions } : {}),
      }, args => {
        if (method === 'encoder') checkStructure(JSON.parse(args.input));
        return gc(upstream, args);
      }, upstream);
    }
  }
  const urlCodecFields = {
    urlPattern: z.string().min(1).max(4096),
    msgPlaceholder: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/).optional(),
  };
  const queryParams = z.record(z.string().max(256), z.union([z.string().max(4096), z.number(), z.boolean(), z.null()])).optional();
  for (const codec of ['url', 'qr']) {
    const upstream = 'encodings.' + codec + '.encoder';
    add('gcscript_encodings_' + codec + '_encoder', codec === 'url'
      ? 'Pack strict JSON into a supplied URL pattern and return the complete custom URL. Use gcscript_encode_url for a standard GameChanger Wallet link.'
      : 'Pack strict JSON into a supplied URL pattern and render the custom URL as a PNG or SVG QR. Use gcscript_encode_qr for a standard styled GameChanger Wallet QR.', {
      input, ...urlCodecFields, encoding, encodingOptions, queryParams,
      ...(codec === 'qr' ? {
        qrResultType: qrFields.qrResultType,
        delivery,
        qrCodeStyle: z.record(z.string().max(64), z.union([z.string().max(65536), z.number(), z.boolean(), z.null()])).optional(),
      } : {}),
    }, args => {
      checkStructure(JSON.parse(args.input));
      return gc(upstream, outputOptions(args, args.msgPlaceholder ?? 'gcscript'));
    }, upstream);
  }
  add('gcscript_encodings_url_decoder', 'Extract and decode JSON from a URL matching the supplied pattern and placeholder. The tool reads the supplied URL text without fetching it.', {
    input: transportInput, ...urlCodecFields, encoding: encoding.unwrap().optional(), encodingOptions,
  }, args => {
    const placeholder = args.msgPlaceholder ?? 'result';
    const options = outputOptions(args, placeholder);
    if (options.urlPattern.split('{' + placeholder + '}').length !== 2) throw Error('Use exactly one message placeholder.');
    options.input = new URL(options.input).href;
    return gc('encodings.url.decoder', options);
  }, 'encodings.url.decoder');
  add('gcscript_decode_url', 'Decode a GameChanger UDC run URL or wallet callback URL and return its JSON payload. The tool reads the supplied URL text without fetching it.', {
    input: transportInput, messageParameter: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/).default('result'),
  }, args => {
    const url = new URL(args.input);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw Error('Use an HTTP(S) UDC URL without credentials.');
    const values = url.searchParams.getAll(args.messageParameter);
    if (values.length > 1) throw Error('The URL contains multiple messages.');
    const payload = values[0] ?? /^\/api\/2\/run\/([\w-]+)\/?$/.exec(url.pathname)?.[1];
    if (!payload) throw Error('No UDC run payload or wallet result was found.');
    return gc('encodings.msg.decoder', { input: payload });
  }, 'encodings.msg.decoder');
  add('gcscript_hash_code', 'Parse the input as strict JSON and return the GC library hash of that JSON value.', { input }, args => {
    checkStructure(JSON.parse(args.input));
    return gc('utils.hashCode', args);
  }, 'utils.hashCode');
  for (const [suffix, label, method] of [
    ['zip', 'ZIP', 'virtualFileSystemToZip'], ['tar_gz', 'TAR.GZ', 'virtualFileSystemToTarGz'],
  ]) {
    const upstream = 'utils.' + method;
    add('gcscript_virtual_filesystem_to_' + suffix, 'Create a ' + label + ' archive from a virtual files map and return it in the MCP response.', { files, delivery },
      args => gc(upstream, { files: checkFiles(args.files) }), upstream);
    const reverse = 'utils.' + (suffix === 'zip' ? 'zipToVirtualFileSystem' : 'tarGzToVirtualFileSystem');
    add('gcscript_' + suffix + '_to_virtual_filesystem', 'Read a ' + label + ' archive supplied as a Base64 data URI and return a virtual files map with Base64 file contents.', { input: transportInput },
      async args => {
        if (!/^data:application\/(?:zip|gzip|octet-stream);base64,[A-Za-z0-9+/]+=*$/.test(args.input)) throw Error('Provide an archive as a base64 data URI.');
        const result = await gc(reverse, args);
        checkFiles(result.files);
        return result;
      }, reverse);
  }
  add('gcscript_buffer_to_data_uri', 'Convert UTF-8 text or Base64-encoded bytes to a data URI using the selected MIME type.', {
    input, encoding: z.enum(['utf8', 'base64']).default('utf8'), mimeType: z.string().regex(/^[a-zA-Z0-9.+-]+\/[a-zA-Z0-9.+-]+$/).max(128).default('application/octet-stream'),
  }, args => gc('utils.bufferToDataURI', args), 'utils.bufferToDataURI');
  add('gcscript_data_uri_to_buffer', 'Decode a data URI and return its bytes as Base64 text.', { input },
    args => gc('utils.dataURIToBuffer', args), 'utils.dataURIToBuffer');

  const view = z.enum(['code', 'node', 'block']).default('code');
  async function link(payload, selectedView) {
    const input = JSON.stringify(payload);
    if (bytes(input) > limits.studioDecodedBytes) throw Error('The project exceeds the Studio link payload limit.');
    const { output } = await gc('encode.url', {
      input, apiVersion: '2', network: 'preprod', encoding: 'gzip',
      urlPattern: studio.url + '?' + studio.parameter + '={gcscript}', disableNetworkRouter: true,
    });
    const url = new URL(output);
    const encoded = url.searchParams.get(studio.parameter);
    if (!encoded || encoded.length > limits.studioEncodedBytes) throw Error('The project exceeds the Studio link limit. Export an archive for import in Studio.');
    url.searchParams.set('view', selectedView);
    return { url: url.href, studioRevision: studio.revision };
  }
  add('ide_open_file', 'Generate an editable GCScript Studio URL and return it in url. The link embeds one source file, including JSONC comments. Share it for the user to open in Studio.', {
    path: z.string().max(1024).default('main.gcscript'), input, view,
  }, ({ path, input, view }) => {
    checkFiles({ [path]: { text: input, encoding: 'utf8' } });
    return link({ format: 'gcscript-studio-file', version: 1, path, file: { text: input, encoding: 'utf8' } }, view);
  });
  add('ide_open_project', 'Generate an editable GCScript Studio URL and return it in url. The link embeds virtual project files, directories, and the selected active file. Share it for the user to open in Studio.', {
    active: z.string().max(1024), files, dirs: z.array(z.string().max(1024)).max(limits.fileCount).default([]), view,
  }, ({ active, files: project, dirs, view }) => {
    checkFiles(project);
    if (!Object.hasOwn(project, active)) throw Error('The active file must exist in the project.');
    for (const name of dirs) {
      const parts = pathParts(name);
      for (let i = 1; i <= parts.length; i++) {
        if (Object.hasOwn(project, parts.slice(0, i).join('/'))) throw Error('A project path is both a file and a directory.');
      }
    }
    return link({ version: studio.projectVersion, id: crypto.randomUUID(), revision: 0, active, dirs, files: project }, view);
  });
  add('docs_use_cases', 'Return the complete agent guide as Markdown, including workflows and tool examples.', {}, () => ({
    markdown: toolchain.guide.markdown, source: toolchain.guide.url,
  }));
  add('gcscript_capabilities', 'Return authoring tool mappings, library and Studio versions, and snapshot fingerprints. Use tools/list for the complete catalog and arguments.', {}, () => ({
    gcVersion, studioRevision: studio.revision, snapshot: toolchain.snapshot,
    tools: [...operations].map(([name, item]) => ({ name, ...(item.upstream ? { method: item.upstream } : {}) })),
  }));
  return operations;
}
