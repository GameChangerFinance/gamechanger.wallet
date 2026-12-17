import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { buildSkillsArtifact } from 'docusaurus-plugin-mcp-server';
import { inside } from '../docusaurus/scripts/paths.mjs';
import catalog from './skills.json' with { type: 'json' };

const git = promisify(execFile);
const maxSkillBytes = 16 * 1024 * 1024;

function resource(filePath, bytes, mimeType) {
  return {
    path: filePath, mimeType, size: bytes.length,
    digest: 'sha256:' + createHash('sha256').update(bytes).digest('hex'),
    blob: bytes.toString('base64'),
  };
}

export async function loadOfficialSkills(scratch, checkout) {
  if (checkout && catalog.length !== 1) throw Error('A local checkout override requires one catalog entry');
  const output = { skills: { version: 1, skills: [] }, sources: [] };
  for (const [index, { repository, ref, directory }] of catalog.entries()) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(repository) || !/^[\w][\w./-]*$/.test(ref) ||
        !/^(?:[\w-]+\/)*[a-z0-9][a-z0-9-]*$/.test(directory)) throw Error('Invalid skill catalog entry');
    const url = 'https://github.com/' + repository;
    const source = checkout ?? await inside(scratch, 'skill-source-' + index);
    if (!checkout) {
      await git('git', ['clone', '--no-checkout', '--depth=1', '--single-branch', '--no-tags', '--branch', ref, '--', url + '.git', source]);
    }
    const run = async (...args) => (await git('git', ['--no-replace-objects', ...args], {
      cwd: source, maxBuffer: maxSkillBytes, encoding: 'buffer',
    })).stdout;
    const origin = (await run('config', '--local', '--get', 'remote.origin.url')).toString().trim().replace(/(?:\.git|\/)$/, '');
    if (origin !== url) throw Error('Skill source does not match the configured repository');
    const revision = (await run('rev-parse', '--verify', 'HEAD^{commit}')).toString().trim();
    const name = path.posix.basename(directory);
    const dir = await inside(scratch, 'skill-package-' + index);
    await fs.mkdir(dir);
    const records = (await run('ls-tree', '-r', '-l', '-z', revision, '--', directory)).toString().split('\0').filter(Boolean);
    let totalSize = 0;
    const extraFiles = [];
    if (records.length > 512) throw Error('Skill exceeds the MCP 512-file limit');
    for (const record of records) {
      const match = /^([0-7]{6}) (blob|commit) ([a-f0-9]{40}) +(-|[0-9]+)\t([\s\S]+)$/.exec(record);
      if (!match) throw Error('Invalid file entry in skill tree');
      const [, mode, kind, oid, size, filename] = match;
      const relative = filename.slice(directory.length + 1);
      if (!relative || relative.includes('\\') || relative.split('/').some(part => !part || part === '.' || part === '..')) {
        throw Error('Unsafe file path in skill tree');
      }
      totalSize += kind === 'commit' ? oid.length : Number(size);
      if (totalSize > maxSkillBytes) throw Error('Skill exceeds the MCP 16 MiB limit');
      const bytes = kind === 'commit' ? Buffer.from(oid) : await run('cat-file', 'blob', oid);
      // The upstream packager omits dotfiles and symlinks. Preserve them as
      // resources, without materializing a link or checking out a submodule.
      if (kind === 'commit' || mode === '120000' || relative.split('/').some(part => part.startsWith('.'))) {
        const mimeType = kind === 'commit' ? 'application/vnd.git.gitlink' :
          mode === '120000' ? 'inode/symlink' : 'application/octet-stream';
        extraFiles.push(resource(relative, bytes, mimeType));
        continue;
      }
      const target = await inside(dir, name + '/' + relative);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, bytes, { flag: 'wx' });
    }
    const { skills } = await buildSkillsArtifact({ builtin: false, dir, siteTitle: 'GameChanger Wallet' });
    const [skill] = skills;
    if (skills.length !== 1 || skill.skillPath !== name) throw Error('Expected one skill with its canonical SKILL.md');
    if (output.skills.skills.some(item => item.skillPath === name)) throw Error('Duplicate skill name: ' + name);
    skill.files.push(...extraFiles);
    for (const file of skill.files) file.path = file.path.split('/').map(encodeURIComponent).join('/');
    output.skills.skills.push(skill);
    output.sources.push({ repository: url, revision, directory });
  }
  return output;
}
