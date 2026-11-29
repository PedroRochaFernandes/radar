/**
 * Checagem rápida sem dependências:
 * 1. todo .js/.mjs do projeto passa no parser do Node;
 * 2. todo import relativo aponta para um arquivo que existe;
 * 3. todo arquivo referenciado no index.html existe.
 */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const problems = [];

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    if (name === 'node_modules' || name.startsWith('.')) return [];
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
    const target = resolve(dirname(file), m[1]);
    if (!existsSync(target)) problems.push(`${relative(root, file)}: import não encontrado ${m[1]}`);
  }
}

const html = readFileSync(join(root, 'index.html'), 'utf8');
for (const m of html.matchAll(/(?:src|href)="(?!https?:|#)([^"]+)"/g)) {
  if (!existsSync(join(root, m[1]))) problems.push(`index.html: arquivo não encontrado ${m[1]}`);
}

if (problems.length) {
  console.error(problems.join('\n\n'));
  process.exit(1);
}
console.log(`OK: ${scripts.length} scripts e o index.html conferidos.`);
