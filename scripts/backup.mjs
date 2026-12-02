/**
 * Cópia consistente do banco (VACUUM INTO), segura com o servidor rodando.
 * Grava em data/backups/radar-AAAA-MM-DD-HHMM.db e mantém as 14 cópias mais novas.
 * Uso: npm run backup   (ou DB_PATH=/caminho/radar.db npm run backup)
 */
import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const dbPath = process.env.DB_PATH || join(root, 'data', 'radar.db');
const dir = process.env.BACKUP_DIR || join(root, 'data', 'backups');
const KEEP = Number(process.env.BACKUP_KEEP || 14);

if (!existsSync(dbPath)) { console.error(`Banco não encontrado: ${dbPath}`); process.exit(1); }
mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().slice(0, 16).replace('T', '-').replace(':', '');
const out = join(dir, `radar-${stamp}.db`);
if (existsSync(out)) rmSync(out);

const db = new DatabaseSync(dbPath);
db.exec(`VACUUM INTO '${out.replace(/'/g, "''")}'`);
db.close();

const copies = readdirSync(dir).filter((f) => /^radar-.*\.db$/.test(f)).sort();
for (const f of copies.slice(0, Math.max(0, copies.length - KEEP))) rmSync(join(dir, f));
console.log(`Backup salvo: ${out} (${(statSync(out).size / 1024).toFixed(0)} KB). Mantendo ${Math.min(copies.length, KEEP)} cópias.`);
