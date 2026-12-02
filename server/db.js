/**
 * Banco SQLite embutido no Node (node:sqlite), com migrações numeradas.
 * Para produção com muitas casas, o plano é migrar para PostgreSQL + PostGIS (ver docs/arquitetura.md).
 */
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const MIGRATIONS = [
  `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'owner')),
    vibes TEXT NOT NULL DEFAULT '[]',
    bairros TEXT NOT NULL DEFAULT '[]',
    budget TEXT NOT NULL DEFAULT 'any',
    prefs TEXT NOT NULL DEFAULT '{}',
    points INTEGER NOT NULL DEFAULT 0,
    onboarded INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE venues (
    id INTEGER PRIMARY KEY,
    owner_id INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    short TEXT NOT NULL,
    bairro TEXT NOT NULL,
    address TEXT NOT NULL DEFAULT '',
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    vibe TEXT NOT NULL,
    feats TEXT NOT NULL DEFAULT '[]',
    crowd TEXT NOT NULL DEFAULT 'bom',
    about TEXT NOT NULL DEFAULT '',
    transit TEXT NOT NULL DEFAULT '',
    reply_time TEXT NOT NULL DEFAULT '~15 min',
    credits_cents INTEGER NOT NULL DEFAULT 0 CHECK (credits_cents >= 0),
    demo INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE events (
    id INTEGER PRIMARY KEY,
    venue_id INTEGER NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    about TEXT NOT NULL DEFAULT '',
    vibe TEXT NOT NULL,
    starts_at INTEGER NOT NULL,
    ends_at INTEGER NOT NULL,
    price_cents INTEGER NOT NULL DEFAULT 0 CHECK (price_cents >= 0),
    tags TEXT NOT NULL DEFAULT '[]',
    featured_until INTEGER,
    promo_text TEXT,
    promo_until INTEGER,
    cancelled INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    CHECK (ends_at > starts_at)
  );
  CREATE INDEX events_time ON events (ends_at, starts_at);

  CREATE TABLE offers (
    id INTEGER PRIMARY KEY,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('lista', 'ingresso', 'mesa', 'camarote')),
    name TEXT NOT NULL,
    about TEXT NOT NULL DEFAULT '',
    price_cents INTEGER NOT NULL DEFAULT 0 CHECK (price_cents >= 0),
    is_group INTEGER NOT NULL DEFAULT 0,
    max_guests INTEGER NOT NULL DEFAULT 10,
    needs_confirmation INTEGER NOT NULL DEFAULT 0,
    pay_at_door INTEGER NOT NULL DEFAULT 0,
    UNIQUE (event_id, kind)
  );

  CREATE TABLE coupons (
    id INTEGER PRIMARY KEY,
    code TEXT NOT NULL,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    venue_id INTEGER REFERENCES venues(id) ON DELETE CASCADE,
    pct INTEGER NOT NULL CHECK (pct BETWEEN 1 AND 100),
    about TEXT NOT NULL,
    used_at INTEGER,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX coupons_user ON coupons (user_id);

  CREATE TABLE reservations (
    id INTEGER PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    user_id INTEGER NOT NULL REFERENCES users(id),
    event_id INTEGER NOT NULL REFERENCES events(id),
    offer_kind TEXT NOT NULL,
    guests INTEGER NOT NULL CHECK (guests > 0),
    arrival_at INTEGER NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    subtotal_cents INTEGER NOT NULL,
    discount_cents INTEGER NOT NULL,
    fee_cents INTEGER NOT NULL,
    total_cents INTEGER NOT NULL,
    coupon_id INTEGER REFERENCES coupons(id),
    status TEXT NOT NULL,
    checked_in_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX reservations_user ON reservations (user_id);
  CREATE INDEX reservations_event ON reservations (event_id);

  CREATE TABLE payments (
    id INTEGER PRIMARY KEY,
    reservation_id INTEGER NOT NULL REFERENCES reservations(id),
    provider TEXT NOT NULL,
    method TEXT NOT NULL CHECK (method IN ('pix', 'card')),
    status TEXT NOT NULL CHECK (status IN ('pendente', 'pago', 'expirado', 'reembolsado', 'cancelado')),
    amount_cents INTEGER NOT NULL,
    external_id TEXT,
    pix_code TEXT,
    expires_at INTEGER,
    created_at INTEGER NOT NULL,
    paid_at INTEGER
  );
  CREATE INDEX payments_reservation ON payments (reservation_id);

  CREATE TABLE follows (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    venue_id INTEGER NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, venue_id)
  );

  CREATE TABLE going (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, event_id)
  );

  CREATE TABLE messages (
    id INTEGER PRIMARY KEY,
    venue_id INTEGER NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sender TEXT NOT NULL CHECK (sender IN ('user', 'venue')),
    body TEXT NOT NULL DEFAULT '',
    coupon_id INTEGER REFERENCES coupons(id),
    created_at INTEGER NOT NULL,
    read_at INTEGER
  );
  CREATE INDEX messages_thread ON messages (venue_id, user_id, created_at);

  CREATE TABLE notifications (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tag TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    link TEXT,
    sponsored INTEGER NOT NULL DEFAULT 0,
    marketing INTEGER NOT NULL DEFAULT 0,
    pushed INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    read_at INTEGER
  );
  CREATE INDEX notifications_user ON notifications (user_id, created_at);

  CREATE TABLE reviews (
    id INTEGER PRIMARY KEY,
    venue_id INTEGER NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reservation_id INTEGER UNIQUE REFERENCES reservations(id),
    stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
    body TEXT NOT NULL DEFAULT '',
    reply TEXT,
    created_at INTEGER NOT NULL,
    replied_at INTEGER
  );

  CREATE TABLE views (
    venue_id INTEGER NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
    day TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (venue_id, day)
  );
  `,
  // v2: vagas por forma de entrada, recuperação de senha e compra de créditos.
  `
  ALTER TABLE offers ADD COLUMN capacity INTEGER CHECK (capacity IS NULL OR capacity > 0);

  CREATE TABLE password_resets (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    used_at INTEGER
  );

  CREATE TABLE credit_orders (
    id INTEGER PRIMARY KEY,
    venue_id INTEGER NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
    amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
    status TEXT NOT NULL CHECK (status IN ('pendente', 'pago', 'expirado')),
    provider TEXT NOT NULL,
    external_id TEXT,
    pix_code TEXT,
    expires_at INTEGER,
    created_at INTEGER NOT NULL,
    paid_at INTEGER
  );
  CREATE INDEX sessions_user ON sessions (user_id);
  `
];

export function openDb(file = ':memory:') {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON;');
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  db.exec('CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL)');
  let row = db.prepare('SELECT version FROM schema_version').get();
  if (!row) { db.prepare('INSERT INTO schema_version (version) VALUES (0)').run(); row = { version: 0 }; }
  for (let i = row.version; i < MIGRATIONS.length; i++) {
    db.exec('BEGIN');
    try {
      db.exec(MIGRATIONS[i]);
      db.prepare('UPDATE schema_version SET version = ?').run(i + 1);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
  return db;
}

export const SCHEMA_VERSION = MIGRATIONS.length;
