/// <reference lib="webworker" />
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { MIGRATIONS, SCHEMA_VERSION } from './schema';
import type { Req, Res, InitInfo, Stmt } from './protocol';

const FILE = '/daftarche.sqlite3';
type Sqlite = Awaited<ReturnType<typeof sqlite3InitModule>>;
type Db = InstanceType<Sqlite['oo1']['DB']>;

let sqlite3: Sqlite;
let db: Db;
let pool: Awaited<ReturnType<Sqlite['installOpfsSAHPoolVfs']>> | null = null;
let info: InitInfo;

function migrate(d: Db) {
  d.exec('PRAGMA foreign_keys = ON;');
  const v = Number(d.selectValue('PRAGMA user_version') ?? 0);
  if (v > SCHEMA_VERSION) throw new Error('newer-schema');
  for (let i = v; i < SCHEMA_VERSION; i++) {
    d.exec('BEGIN');
    try {
      d.exec(MIGRATIONS[i]);
      d.exec(`PRAGMA user_version = ${i + 1}`);
      d.exec('COMMIT');
    } catch (e) {
      d.exec('ROLLBACK');
      throw e;
    }
  }
}

async function init(): Promise<InitInfo> {
  sqlite3 = await sqlite3InitModule();
  try {
    pool = await sqlite3.installOpfsSAHPoolVfs({ name: 'daftarche-pool' });
    db = new pool.OpfsSAHPoolDb(FILE);
    info = { mode: 'opfs', version: SCHEMA_VERSION, sqlite: sqlite3.version.libVersion };
  } catch (e) {
    const msg = String((e as Error)?.message || e);
    const locked = /lock|NoModificationAllowed|access handle|InvalidState/i.test(msg);
    db = new sqlite3.oo1.DB(':memory:', 'c');
    info = { mode: 'memory', reason: locked ? 'locked' : 'no-opfs', version: SCHEMA_VERSION, sqlite: sqlite3.version.libVersion };
  }
  migrate(db);
  return info;
}

function query(sql: string, bind?: Stmt['bind']) {
  return db.exec({ sql, bind: bind as never, rowMode: 'object', returnValue: 'resultRows' });
}

function tx(stmts: Stmt[]) {
  db.exec('BEGIN');
  try {
    for (const s of stmts) db.exec({ sql: s.sql, bind: s.bind as never });
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  return true;
}

function exportDb(): Uint8Array {
  if (pool && info.mode === 'opfs') return pool.exportFile(FILE);
  return sqlite3.capi.sqlite3_js_db_export(db);
}

/** فایل پشتیبان را جایگزین می‌کند. اگر نامعتبر بود، داده‌ی قبلی سر جایش برمی‌گردد. */
async function importDb(bytes: Uint8Array) {
  const header = new TextDecoder().decode(bytes.slice(0, 15));
  if (header !== 'SQLite format 3') throw new Error('not-sqlite');
  // اعتبارسنجی در حافظه
  const probe = new sqlite3.oo1.DB(':memory:', 'c');
  try {
    const p = sqlite3.wasm.allocFromTypedArray(bytes);
    const rc = sqlite3.capi.sqlite3_deserialize(probe.pointer!, 'main', p, bytes.byteLength, bytes.byteLength,
      sqlite3.capi.SQLITE_DESERIALIZE_FREEONCLOSE | sqlite3.capi.SQLITE_DESERIALIZE_RESIZEABLE);
    if (rc) throw new Error('not-sqlite');
    const v = Number(probe.selectValue('PRAGMA user_version') ?? 0);
    if (v > SCHEMA_VERSION) throw new Error('newer-schema');
    const hasProjects = probe.selectValue("SELECT count(*) FROM sqlite_master WHERE type='table' AND name='projects'");
    if (!hasProjects) throw new Error('not-daftarche');
  } finally {
    probe.close();
  }
  if (pool && info.mode === 'opfs') {
    const backup = pool.exportFile(FILE);
    db.close();
    try {
      await pool.importDb(FILE, bytes);
      db = new pool.OpfsSAHPoolDb(FILE);
      migrate(db);
    } catch (e) {
      await pool.importDb(FILE, backup);
      db = new pool.OpfsSAHPoolDb(FILE);
      throw e;
    }
  } else {
    db.close();
    db = new sqlite3.oo1.DB(':memory:', 'c');
    const p = sqlite3.wasm.allocFromTypedArray(bytes);
    sqlite3.capi.sqlite3_deserialize(db.pointer!, 'main', p, bytes.byteLength, bytes.byteLength,
      sqlite3.capi.SQLITE_DESERIALIZE_FREEONCLOSE | sqlite3.capi.SQLITE_DESERIALIZE_RESIZEABLE);
    migrate(db);
  }
  return true;
}

const ready = init();

self.onmessage = async (ev: MessageEvent<Req>) => {
  const m = ev.data;
  const reply = (r: Res) => (self as unknown as Worker).postMessage(r);
  try {
    const i = await ready;
    let data: unknown;
    switch (m.type) {
      case 'init': data = i; break;
      case 'query': data = query(m.sql, m.bind); break;
      case 'tx': data = tx(m.stmts); break;
      case 'export': data = exportDb(); break;
      case 'import': data = await importDb(m.bytes); break;
    }
    reply({ id: m.id, ok: true, data });
  } catch (e) {
    reply({ id: m.id, ok: false, error: String((e as Error)?.message || e) });
  }
};
