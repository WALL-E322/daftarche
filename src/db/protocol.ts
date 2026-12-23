export type Bind = (string | number | null | Uint8Array)[];
export type Stmt = { sql: string; bind?: Bind };
export type Req =
  | { id: number; type: 'init' }
  | { id: number; type: 'query'; sql: string; bind?: Bind }
  | { id: number; type: 'tx'; stmts: Stmt[] }
  | { id: number; type: 'export' }
  | { id: number; type: 'import'; bytes: Uint8Array };
export type InitInfo = { mode: 'opfs' | 'memory'; reason?: 'no-opfs' | 'locked'; version: number; sqlite: string };
export type Res = { id: number; ok: true; data: unknown } | { id: number; ok: false; error: string };
