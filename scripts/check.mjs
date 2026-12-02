/**
 * Checagem rápida sem dependências:
 * 1. todo .js/.mjs passa no parser do Node;
 * 2. todo import relativo aponta para um arquivo que existe;
 * 3. todo arquivo local referenciado no web/index.html e no service worker existe.
 */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const problems = [];

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    if (['node_modules', 'data'].includes(name) || name.startsWith('.')) return [];
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const scripts = walk(root).filter((f) => /\.(m?js)$/.test(f));
for (const file of scripts) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (err) {
    problems.push(`${relative(root, file)}: erro de sintaxe\n${String(err.stderr || err.message).trim()}`);
  }
  const code = readFileSync(file, 'utf8');
  for (const m of code.matchAll(/(?:import|export)\s[^'"]*?from\s+['"](\.[^'"]+)['"]/g)) {
    if (!existsSync(resolve(dirname(file), m[1]))) problems.push(`${relative(root, file)}: import não encontrado ${m[1]}`);
  }
}

/** Caminho absoluto do site → arquivo no disco (/shared vem da pasta shared, o resto de web). */
const onDisk = (p) => (p.startsWith('/shared/') ? join(root, p) : join(root, 'web', p));
const html = readFileSync(join(root, 'web', 'index.html'), 'utf8');
for (const m of html.matchAll(/(?:src|href)="(\/[^"]*)"/g)) {
  if (m[1] !== '/' && !existsSync(onDisk(m[1]))) problems.push(`web/index.html: arquivo não encontrado ${m[1]}`);
}
const sw = readFileSync(join(root, 'web', 'sw.js'), 'utf8');
for (const m of sw.matchAll(/'(\/[a-z0-9/._-]+\.[a-z]+)'/gi)) {
  if (!existsSync(onDisk(m[1]))) problems.push(`web/sw.js: arquivo do cache não encontrado ${m[1]}`);
}

if (problems.length) {
  console.error(problems.join('\n\n'));
  process.exit(1);
}
console.log(`OK: ${scripts.length} scripts, web/index.html e o service worker conferidos.`);
