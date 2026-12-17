export function pathParts(name) {
  if (name.length > 1024 || /[\\:%?#\u0000-\u001f\u007f]/u.test(name)) throw Error('Use a relative POSIX project path.');
  const parts = name.split('/');
  if (parts.some(part => !part || part !== part.trim() || part === '.' || part === '..' ||
      part.length > 255 || ['__proto__', 'constructor', 'prototype'].includes(part))) {
    throw Error('Use a relative POSIX project path without leading or trailing whitespace in any segment.');
  }
  return parts;
}

export function checkPathConflicts(names) {
  const paths = new Set(names);
  if (paths.size !== names.length) throw Error('Duplicate archive file path.');
  for (const name of paths) {
    const parts = pathParts(name);
    while (parts.length > 1) {
      parts.pop();
      if (paths.has(parts.join('/'))) throw Error('A project path is both a file and a directory.');
    }
  }
}
