import { checkPathConflicts, pathParts } from './virtual-path.mjs';

// Execute the same GC operations across the supported runtimes.
export async function executeGc({ operation, options, bounds }, library) {
  const { input, files, ...params } = options;
  if (params.build) {
    const { build, ...outputOptions } = params;
    const { output } = await executeGc({ operation: 'build.file', options: build, bounds }, library);
    return executeGc({ operation, options: { ...outputOptions, input: JSON.stringify(output) }, bounds }, library);
  }
  if (operation === 'build.file') {
    const virtualFiles = Object.fromEntries(Object.entries(files).map(([name, file]) => [
      name, { data: library.utils.Buffer.from(file.text, file.encoding), ...(file.mimeType ? { mimeType: file.mimeType } : {}) },
    ]));
    const result = await library.build.file({ ...params, input, files: virtualFiles, appWorkingDir: '/', allowedProtocols: ['app'] });
    return { output: JSON.parse(new TextDecoder().decode(library.utils.dataURIToBuffer(result))) };
  }
  if (operation === 'validate.file') {
    const result = await library.validate.file({ ...params, input });
    return { report: JSON.parse(new TextDecoder().decode(library.utils.dataURIToBuffer(result))) };
  }
  async function expandedSize(data, format, maxBytes, collect) {
    const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream(format)).getReader();
    let size = 0;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) return size;
        size += value.byteLength;
        if (size > maxBytes) throw Error('The expanded payload exceeds the size limit.');
        collect?.push(value);
      }
    } finally {
      await reader.cancel();
    }
  }

  if (operation === 'utils.dataURIToBuffer') {
    return { output: library.utils.Buffer.from(library.utils.dataURIToBuffer(input)).toString('base64'), encoding: 'base64' };
  }
  if (operation === 'utils.bufferToDataURI') {
    return { output: library.utils.bufferToDataURI(library.utils.Buffer.from(input, params.encoding), params.mimeType) };
  }
  if (operation === 'utils.zipToVirtualFileSystem' || operation === 'utils.tarGzToVirtualFileSystem') {
    const isZip = operation === 'utils.zipToVirtualFileSystem';
    const data = new Uint8Array(library.utils.dataURIToBuffer(input));
    const names = [];
    const utf8 = new TextDecoder('utf-8', { fatal: true });
    if (isZip) {
      const view = new DataView(data.buffer);
      const end = data.byteLength - 22;
      if (end < 0 || view.getUint32(end, true) !== 0x06054b50 || view.getUint16(end + 4, true) || view.getUint16(end + 6, true)) {
        throw Error('Use a single-part ZIP without an archive comment.');
      }
      const count = view.getUint16(end + 10, true);
      let cursor = view.getUint32(end + 16, true);
      if (count !== view.getUint16(end + 8, true) || count > bounds.fileCount ||
          cursor > end || cursor + view.getUint32(end + 12, true) !== end) throw Error('Invalid or oversized ZIP directory.');
      let total = 0;
      for (let index = 0; index < count; index++) {
        if (cursor + 46 > end || view.getUint32(cursor, true) !== 0x02014b50) throw Error('Invalid ZIP entry.');
        const flags = view.getUint16(cursor + 8, true);
        const method = view.getUint16(cursor + 10, true);
        const compressed = view.getUint32(cursor + 20, true);
        const expanded = view.getUint32(cursor + 24, true);
        const local = view.getUint32(cursor + 42, true);
        if ((flags & 1) || (method !== 0 && method !== 8) || expanded > bounds.fileBytes ||
            (total += expanded) > bounds.projectBytes || local + 30 > cursor ||
            view.getUint32(local, true) !== 0x04034b50 || view.getUint16(local + 8, true) !== method) {
          throw Error('Unsupported or oversized ZIP entry.');
        }
        const offset = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
        if (offset + compressed > cursor) throw Error('Invalid ZIP entry length.');
        const actual = method === 0 ? compressed : await expandedSize(data.subarray(offset, offset + compressed), 'deflate-raw', expanded);
        if (actual !== expanded) throw Error('ZIP entry size does not match its directory.');
        const nameEnd = cursor + 46 + view.getUint16(cursor + 28, true);
        const next = nameEnd + view.getUint16(cursor + 30, true) + view.getUint16(cursor + 32, true);
        if (next > end) throw Error('Invalid ZIP directory length.');
        const name = utf8.decode(data.subarray(cursor + 46, nameEnd));
        if (name.endsWith('/')) pathParts(name.slice(0, -1));
        else names.push(name);
        cursor = next;
      }
      if (cursor !== end) throw Error('Invalid ZIP directory length.');
    } else {
      const chunks = [];
      const expandedBytes = await expandedSize(data, 'gzip', bounds.projectBytes + bounds.fileCount * 1024 + 1024, chunks);
      const tar = new Uint8Array(expandedBytes);
      let position = 0;
      for (const chunk of chunks) {
        tar.set(chunk, position);
        position += chunk.byteLength;
      }
      const field = (offset, length) => {
        const raw = tar.subarray(offset, offset + length);
        const end = raw.indexOf(0);
        return utf8.decode(end < 0 ? raw : raw.subarray(0, end));
      };
      let total = 0;
      let count = 0;
      let offset = 0;
      for (; offset + 512 <= tar.length;) {
        if (tar.subarray(offset, offset + 512).every(byte => byte === 0)) break;
        const length = field(offset + 124, 12).trim();
        if (!/^[0-7]+$/.test(length)) throw Error('Invalid TAR entry size.');
        const size = Number.parseInt(length, 8);
        const next = offset + 512 + Math.ceil(size / 512) * 512;
        if (size > bounds.fileBytes || (total += size) > bounds.projectBytes ||
            ++count > bounds.fileCount || next > tar.length) throw Error('Invalid or oversized TAR entry.');
        const name = [field(offset + 345, 155), field(offset, 100)].filter(Boolean).join('/');
        const kind = tar[offset + 156];
        if (kind === 0 || kind === 48) names.push(name);
        else if (kind === 53 && size === 0) pathParts(name.replace(/\/$/, ''));
        else throw Error('Use a TAR archive with regular files and directories.');
        offset = next;
      }
      if (offset + 512 > tar.length || tar.subarray(offset).some(byte => byte !== 0)) {
        throw Error('Invalid TAR end marker.');
      }
    }
    checkPathConflicts(names);
    const decoded = library.utils[operation.split('.')[1]](input);
    const entries = Object.entries(decoded);
    if (entries.length > bounds.fileCount) throw Error('The archive contains too many files.');
    let total = 0;
    return { files: Object.fromEntries(entries.map(([name, file]) => {
      if (file.data.byteLength > bounds.fileBytes || (total += file.data.byteLength) > bounds.projectBytes) throw Error('The archive exceeds the project size limit.');
      return [name, { text: library.utils.Buffer.from(file.data).toString('base64'), encoding: 'base64' }];
    })) };
  }
  if (operation.startsWith('encodings.')) {
    const [, codec, method] = operation.split('.');
    let payload = input;
    let effectiveCodec = codec;
    if (codec === 'url' && method === 'decoder') {
      // GC 1.2.6's URL decoder calls split() on an array. Extract the URL
      // transport payload here and keep GC's official message decoding.
      const [before, after] = params.urlPattern.split('{' + (params.msgPlaceholder ?? 'result') + '}');
      if (!input.startsWith(before) || !input.endsWith(after) || input.length <= before.length + after.length) {
        throw Error('The URL does not match the supplied message pattern.');
      }
      payload = input.slice(before.length, input.length - after.length);
      effectiveCodec = 'msg';
    }
    if (method === 'decoder' && (effectiveCodec === 'gzip' || (effectiveCodec === 'msg' && payload.startsWith('1-')))) {
      const compressed = (effectiveCodec === 'msg' ? payload.slice(2) : payload).replace(/-/g, '+').replace(/_/g, '/');
      await expandedSize(new Uint8Array(library.utils.Buffer.from(compressed, 'base64')), 'gzip', bounds.projectBytes);
    }
    return { output: await library.encodings[effectiveCodec][method](method === 'encoder' ? JSON.parse(payload) : payload, params) };
  }
  if (operation === 'utils.getSchemaDefOf') {
    const result = library.utils.getSchemaDefOf(params.useSchema, input);
    if (!result) return { definition: null };
    const { key, schemaFile, schemaPath, fragment } = result;
    if (new TextEncoder().encode(JSON.stringify(fragment)).length > bounds.schemaFragmentBytes) {
      throw Error('Select a narrower JSON Pointer or use the min schema.');
    }
    return { definition: { key, schemaFile, schemaPath, fragment } };
  }
  if (operation === 'utils.hashCode') return { hash: library.utils.hashCode(JSON.parse(input)) };
  if (operation === 'utils.virtualFileSystemToZip' || operation === 'utils.virtualFileSystemToTarGz') {
    const archiveFiles = Object.fromEntries(Object.entries(files).map(([name, file]) => [
      name, { data: library.utils.Buffer.from(file.text, file.encoding), ...(file.mimeType ? { mimeType: file.mimeType } : {}) },
    ]));
    return { output: library.utils[operation.split('.')[1]](archiveFiles) };
  }
  const [group, method] = operation.split('.');
  if (group !== 'snippet') return { output: await library[group][method]({ ...params, input }) };
  const source = JSON.parse(input);
  const suffix = Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
  const markers = Object.fromEntries(['<', '>', '&', '\u2028', '\u2029'].map((char, i) => [char, 'GC' + suffix + 'T' + i + 'END']));
  const scriptInHtml = ['html', 'html-zero', 'react'].includes(method);
  const protect = value => value.replace(/[<>&\u2028\u2029]/gu, char => markers[char]);
  const safeInput = scriptInHtml ? protect(JSON.stringify(source)) : input;
  const htmlEscape = value => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const scriptEscape = value => JSON.stringify(value).slice(1, -1).replace(/[<>&'\u2028\u2029]/gu,
    char => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'));
  const labels = { ...params.snippetArgs };
  if (method === 'html-zero') {
    if (!labels.title && typeof source.title === 'string' && source.title.trim()) labels.title = source.title.trim();
    if (!labels.description && typeof source.description === 'string' && source.description.trim()) labels.description = source.description.trim();
  }
  const escapedLabels = Object.entries(labels).map(([key, value], i) => [key, value, 'GC' + suffix + 'LABEL' + i + 'END']);
  const optionsWithMarkers = Object.fromEntries(escapedLabels.map(([key,, marker]) => [key, marker]));
  const raw = await library.snippet[method]({ ...params, input: safeInput, snippetArgs: optionsWithMarkers });
  const mimeType = raw.startsWith('data:') ? raw.slice(5).split(/[;,]/)[0] : 'text/plain';
  const output = raw.startsWith('data:') ? new TextDecoder().decode(library.utils.dataURIToBuffer(raw)) : raw;
  let escaped = output.split(/(<script\b[^>]*>[\s\S]*?<\/script\s*>)/gi).map((part, i) => {
    const inScript = i % 2 === 1;
    for (const [char, marker] of Object.entries(markers)) part = part.replaceAll(marker, () => inScript ? scriptEscape(char) : htmlEscape(char));
    for (const [, value, marker] of escapedLabels) part = part.replaceAll(marker, () => inScript ? scriptEscape(value) : htmlEscape(value));
    return part;
  }).join('');
  if (method === 'button') {
    const url = await library.encode.url({ ...params, input });
    const attribute = 'href="' + url + '"';
    if (!escaped.includes(attribute)) throw Error('The GC button template changed unexpectedly.');
    escaped = escaped.replace(attribute, () => 'href="' + htmlEscape(url) + '"');
  }
  if (method === 'express') {
    const route = 'const resultObj = await gc.encodings.msg.decoder(resultRaw);';
    const listener = 'app.listen(port, function ()';
    if (!escaped.includes(route) || !escaped.includes(listener)) throw Error('The GC Express template changed unexpectedly.');
    escaped = "import { gunzipSync } from 'node:zlib';\n" + escaped
      .replace(route, () => `let resultObj;
    try {
      if (typeof resultRaw !== 'string' || resultRaw.length > ${bounds.projectBytes} ||
          !/^[01]-[A-Za-z0-9_-]+$/.test(resultRaw)) {
        return res.status(400).json({ error: 'Invalid wallet result.' });
      }
      const bytes = Buffer.from(resultRaw.slice(2), 'base64url');
      const decoded = resultRaw.startsWith('1-')
        ? gunzipSync(bytes, { maxOutputLength: ${bounds.projectBytes} })
        : bytes;
      resultObj = JSON.parse(decoded.toString('utf8'));
    } catch {
      return res.status(400).json({ error: 'Invalid or oversized wallet result.' });
    }`)
      .replace(listener, 'app.listen(port, host, function ()');
  }
  if (method === 'html-zero') {
    escaped = escaped.replace("errorBox.innerHTML='Error: '+error", "errorBox.textContent='Error: '+error")
      .replace('resultsBox.innerHTML=JSON.stringify(', 'resultsBox.textContent=JSON.stringify(');
  }
  if (method === 'html' || method === 'react') {
    const title = typeof source?.title === 'string' && source.title.trim() || 'Cardano Dapp';
    const slug = title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    escaped = escaped.replace(/\bid: 'gc-dapp-[a-z0-9-]+'/, () => "id: 'gc-dapp-" + (slug || 'example') + "'");
    // GC templates intentionally support formatted field HTML. Retain passive
    // markup while keeping callbacks, form controls, scripts and embeds inert.
    function gcSanitizeField(value) {
      const template = document.createElement('template');
      template.innerHTML = String(value ?? '');
      const allowed = new Set(['A', 'B', 'BLOCKQUOTE', 'BR', 'CODE', 'DIV', 'EM', 'H2', 'H3', 'HR', 'I', 'KBD', 'LI', 'OL', 'P', 'PRE', 'SMALL', 'SPAN', 'STRONG', 'UL']);
      for (const element of Array.from(template.content.querySelectorAll('*'))) {
        if (!allowed.has(element.tagName)) {
          element.replaceWith(document.createTextNode(element.textContent));
          continue;
        }
        for (const attribute of Array.from(element.attributes)) {
          if (element.tagName === 'A' && attribute.name === 'href') {
            try {
              const url = new URL(attribute.value, document.baseURI);
              if (['https:', 'http:', 'mailto:'].includes(url.protocol) && !url.username && !url.password) continue;
            } catch { /* Invalid links are rendered as text. */ }
          }
          element.removeAttribute(attribute.name);
        }
      }
      return template.innerHTML;
    }
    function gcEscapeText(value) {
      const element = document.createElement('span');
      element.textContent = String(value ?? '');
      return element.innerHTML;
    }
    escaped = escaped.replace('<head>', match => match + '<script>' + gcSanitizeField.toString() + '\n' + gcEscapeText.toString() + '</script>')
      .replace('node.innerHTML = field.html;', 'node.innerHTML = gcSanitizeField(field.html);')
      .replace('__html: field.html', '__html: gcSanitizeField(field.html)');
    for (const field of ['app.ui.intentSummary.title', 'app.ui.intentSummary.lead', 'app.ui.intentSummary.sub', 'app.ui.currentIntentKey']) {
      escaped = escaped.replaceAll('${' + field + '}', '${gcEscapeText(' + field + ')}');
    }
  }
  return { output: escaped, mimeType };
}
