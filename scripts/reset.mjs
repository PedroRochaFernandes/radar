/** Apaga o banco local (data/radar.db). No próximo `npm start`, os dados de demonstração são recriados. */
import { rmSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const db = process.env.DB_PATH || join(root, 'data', 'radar.db');
let removed = 0;
for (const f of [db, db + '-wal', db + '-shm']) {
  if (existsSync(f)) { rmSync(f); removed++; }
}
console.log(removed ? `Banco apagado: ${db}` : 'Não havia banco para apagar.');
