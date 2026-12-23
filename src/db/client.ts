import type { Bind, InitInfo, Req, Res, Stmt } from './protocol';

const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
let seq = 0;
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
worker.onmessage = (ev: MessageEvent<Res>) => {
  const p = pending.get(ev.data.id);
  if (!p) return;
  pending.delete(ev.data.id);
  if (ev.data.ok) p.resolve(ev.data.data);
  else p.reject(new Error(ev.data.error));
};
type Body = Req extends infer R ? (R extends { id: number } ? Omit<R, 'id'> : never) : never;
function call<T>(body: Body): Promise<T> {
  const id = ++seq;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
    worker.postMessage({ ...body, id });
  });
}

export const db = {
  init: () => call<InitInfo>({ type: 'init' }),
  query: <T = Record<string, unknown>>(sql: string, bind?: Bind) => call<T[]>({ type: 'query', sql, bind }),
  one: async <T = Record<string, unknown>>(sql: string, bind?: Bind) => (await call<T[]>({ type: 'query', sql, bind }))[0] as T | undefined,
  tx: (stmts: Stmt[]) => call<boolean>({ type: 'tx', stmts }),
  export: () => call<Uint8Array>({ type: 'export' }),
  import: (bytes: Uint8Array) => call<boolean>({ type: 'import', bytes }),
};
export type { Stmt };
