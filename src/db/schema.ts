/** مهاجرت‌های پایگاه داده. نسخه در PRAGMA user_version نگه داشته می‌شود. */
export const MIGRATIONS: string[] = [
  /* 1 */ `
  CREATE TABLE projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
    address TEXT,
    area_m2 REAL CHECK (area_m2 IS NULL OR area_m2 BETWEEN 1 AND 100000),
    start_date TEXT,
    budget INTEGER NOT NULL DEFAULT 0 CHECK (budget >= 0),
    city_name TEXT, city_region TEXT, lat REAL, lon REAL,
    closed_at TEXT, closing_note TEXT,
    coop_type TEXT NOT NULL DEFAULT 'partnership'
      CHECK (coop_type IN ('solo','partnership','land_partnership','cost_plus','per_meter')),
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL, archived_at TEXT
  );
  CREATE TABLE options (
    id TEXT PRIMARY KEY,
    project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
    list_key TEXT NOT NULL CHECK (list_key IN ('category','party_role','delay_reason','unit')),
    label TEXT NOT NULL CHECK (length(label) BETWEEN 1 AND 30),
    icon TEXT,
    system_key TEXT,
    sort INTEGER NOT NULL,
    archived_at TEXT
  );
  CREATE UNIQUE INDEX ux_option_label ON options(ifnull(project_id,''), list_key, label) WHERE archived_at IS NULL;
  CREATE TABLE partners (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 30),
    color_index INTEGER NOT NULL CHECK (color_index BETWEEN 0 AND 7),
    sort INTEGER NOT NULL,
    UNIQUE (project_id, name)
  );
  CREATE TABLE share_periods (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    effective_from TEXT NOT NULL,
    note TEXT,
    UNIQUE (project_id, effective_from)
  );
  CREATE TABLE share_allocations (
    period_id TEXT NOT NULL REFERENCES share_periods(id) ON DELETE CASCADE,
    partner_id TEXT NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
    share_bp INTEGER NOT NULL CHECK (share_bp BETWEEN 0 AND 10000),
    PRIMARY KEY (period_id, partner_id)
  );
  CREATE TABLE parties (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
    role_id TEXT NOT NULL REFERENCES options(id),
    phone TEXT, note TEXT,
    archived_at TEXT
  );
  CREATE UNIQUE INDEX ux_party_name ON parties(project_id, name) WHERE archived_at IS NULL;
  CREATE TABLE expenses (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    amount INTEGER NOT NULL CHECK (amount > 0 AND amount <= 10000000000000),
    title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 80),
    category_id TEXT NOT NULL REFERENCES options(id),
    payer_id TEXT NOT NULL REFERENCES partners(id) ON DELETE RESTRICT,
    party_id TEXT REFERENCES parties(id),
    method TEXT NOT NULL CHECK (method IN ('cash','cheque','credit')),
    due_date TEXT,
    status TEXT NOT NULL CHECK (status IN ('paid','open')),
    spent_on TEXT NOT NULL,
    note TEXT,
    settled_at TEXT,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT,
    CHECK (method <> 'cheque' OR due_date IS NOT NULL),
    CHECK (method <> 'cash' OR status = 'paid')
  );
  CREATE INDEX ix_exp_project_date ON expenses(project_id, spent_on DESC) WHERE deleted_at IS NULL;
  CREATE TABLE settlements (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    from_partner_id TEXT NOT NULL REFERENCES partners(id) ON DELETE RESTRICT,
    to_partner_id TEXT NOT NULL REFERENCES partners(id) ON DELETE RESTRICT,
    amount INTEGER NOT NULL CHECK (amount > 0 AND amount <= 10000000000000),
    paid_on TEXT NOT NULL,
    note TEXT,
    created_at TEXT NOT NULL, deleted_at TEXT,
    CHECK (from_partner_id <> to_partner_id)
  );
  CREATE TABLE receipts (
    id TEXT PRIMARY KEY,
    expense_id TEXT NOT NULL UNIQUE REFERENCES expenses(id) ON DELETE CASCADE,
    mime TEXT NOT NULL, bytes BLOB NOT NULL, created_at TEXT NOT NULL
  );
  CREATE TABLE plan_stages (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 40),
    sort INTEGER NOT NULL
  );
  CREATE TABLE plan_items (
    id TEXT PRIMARY KEY,
    stage_id TEXT NOT NULL REFERENCES plan_stages(id) ON DELETE CASCADE,
    title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 80),
    target_date TEXT, note TEXT,
    done_at TEXT,
    sort INTEGER NOT NULL
  );
  CREATE TABLE weather_rules (
    project_id TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
    cold_c REAL NOT NULL DEFAULT 4   CHECK (cold_c BETWEEN -10 AND 15),
    freeze_c REAL NOT NULL DEFAULT 0 CHECK (freeze_c BETWEEN -20 AND 5),
    rain_mm REAL NOT NULL DEFAULT 1  CHECK (rain_mm BETWEEN 0.1 AND 20),
    prob_bad INTEGER NOT NULL DEFAULT 60  CHECK (prob_bad BETWEEN 10 AND 100),
    prob_warn INTEGER NOT NULL DEFAULT 30 CHECK (prob_warn BETWEEN 5 AND 95),
    heat_c REAL NOT NULL DEFAULT 35  CHECK (heat_c BETWEEN 25 AND 50),
    wind_kmh REAL NOT NULL DEFAULT 40 CHECK (wind_kmh BETWEEN 10 AND 120),
    CHECK (freeze_c <= cold_c), CHECK (prob_warn < prob_bad)
  );
  CREATE TABLE inventory (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 50),
    qty REAL NOT NULL CHECK (qty > 0),
    unit_id TEXT NOT NULL REFERENCES options(id),
    place TEXT, note TEXT, updated_at TEXT NOT NULL
  );
  CREATE TABLE site_logs (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    log_date TEXT NOT NULL,
    workers INTEGER NOT NULL DEFAULT 0 CHECK (workers BETWEEN 0 AND 999),
    done TEXT, issues TEXT,
    delayed INTEGER NOT NULL DEFAULT 0 CHECK (delayed IN (0,1)),
    delay_reason_id TEXT REFERENCES options(id),
    weather_json TEXT,
    UNIQUE (project_id, log_date)
  );
  CREATE TABLE weather_cache (key TEXT PRIMARY KEY, fetched_at TEXT NOT NULL, payload_json TEXT NOT NULL);
  CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `,
];
export const SCHEMA_VERSION = MIGRATIONS.length;
