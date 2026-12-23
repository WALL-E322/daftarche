import { db, type Stmt } from '../db/client';
import { computeBalances, transfers, type Balance, type Transfer } from '../domain/settlement';
import { nowIso, todayISO, uid } from '../lib/format';
import { UserError, listPartners, listPeriods } from './projects';
import type { Expense, Method, Partner, PeriodRow, SettlementRow } from './types';

const S = (sql: string, bind: Stmt['bind'] = []): Stmt => ({ sql, bind });
export const MAX_AMOUNT = 10_000_000_000_000;

export type ExpenseInput = {
  id?: string; amount: number; title: string; category_id: string; payer_id: string; party_id: string | null;
  method: Method; due_date: string | null; spent_on: string; note: string | null;
};
export async function listExpenses(projectId: string) {
  return db.query<Expense>(`SELECT e.*, (SELECT count(*) FROM receipts r WHERE r.expense_id=e.id) has_receipt
    FROM expenses e WHERE e.project_id=? AND e.deleted_at IS NULL ORDER BY e.spent_on DESC, e.created_at DESC`, [projectId]);
}
export async function saveExpense(projectId: string, e: ExpenseInput, receipt?: { bytes: Uint8Array; mime: string } | 'remove') {
  if (!Number.isInteger(e.amount) || e.amount <= 0) throw new UserError('مبلغ را به تومان وارد کنید.');
  if (e.amount > MAX_AMOUNT) throw new UserError('این مبلغ بیش از حد بزرگ است.');
  if (!e.title.trim()) throw new UserError('چند کلمه شرح بنویسید.');
  if (e.method === 'cheque' && !e.due_date) throw new UserError('برای چک، تاریخ سررسید لازم است.');
  const now = nowIso();
  const st: Stmt[] = [];
  let id = e.id;
  if (id) {
    const old = await db.one<Expense>('SELECT * FROM expenses WHERE id=?', [id]);
    // تغییر نحوه‌ی پرداخت، وضعیت را از نو تعیین می‌کند (بخش ۸)
    const status = e.method === 'cash' ? 'paid' : old && old.method === e.method ? old.status : 'open';
    st.push(S(`UPDATE expenses SET amount=?, title=?, category_id=?, payer_id=?, party_id=?, method=?, due_date=?, status=?, spent_on=?, note=?, settled_at=?, updated_at=? WHERE id=?`,
      [e.amount, e.title.trim(), e.category_id, e.payer_id, e.party_id, e.method, e.method === 'cheque' ? e.due_date : null, status, e.spent_on, e.note || null,
        status === 'paid' && e.method !== 'cash' ? old?.settled_at ?? null : null, now, id]));
  } else {
    id = uid();
    st.push(S(`INSERT INTO expenses (id,project_id,amount,title,category_id,payer_id,party_id,method,due_date,status,spent_on,note,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [id, projectId, e.amount, e.title.trim(), e.category_id, e.payer_id, e.party_id, e.method,
      e.method === 'cheque' ? e.due_date : null, e.method === 'cash' ? 'paid' : 'open', e.spent_on, e.note || null, now, now]));
  }
  if (receipt === 'remove') st.push(S('DELETE FROM receipts WHERE expense_id=?', [id]));
  else if (receipt) {
    st.push(S('DELETE FROM receipts WHERE expense_id=?', [id]));
    st.push(S('INSERT INTO receipts (id,expense_id,mime,bytes,created_at) VALUES (?,?,?,?,?)', [uid(), id, receipt.mime, receipt.bytes, now]));
  }
  await db.tx(st);
  return id;
}
export async function softDeleteExpense(id: string, on: boolean) { await db.tx([S('UPDATE expenses SET deleted_at=?, updated_at=? WHERE id=?', [on ? nowIso() : null, nowIso(), id])]); }
export async function setExpenseStatus(id: string, paid: boolean) {
  await db.tx([S(`UPDATE expenses SET status=?, settled_at=?, updated_at=? WHERE id=? AND method<>'cash'`, [paid ? 'paid' : 'open', paid ? todayISO() : null, nowIso(), id])]);
}
export async function getReceipt(expenseId: string) {
  return db.one<{ mime: string; bytes: Uint8Array }>('SELECT mime, bytes FROM receipts WHERE expense_id=?', [expenseId]);
}
export async function titleSuggestions(projectId: string, prefix: string) {
  const p = prefix.trim();
  if (p.length < 1) return [];
  return db.query<{ title: string; category_id: string; party_id: string | null; n: number }>(`
    SELECT title, category_id, party_id, count(*) n FROM expenses
    WHERE project_id=? AND deleted_at IS NULL AND title LIKE ? AND title <> ?
    GROUP BY title ORDER BY n DESC, max(created_at) DESC LIMIT 4`, [projectId, `%${p}%`, p]);
}
export async function lastPayer(projectId: string) {
  return (await db.one<{ payer_id: string }>('SELECT payer_id FROM expenses WHERE project_id=? AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1', [projectId]))?.payer_id;
}

// ---------- تسویه ----------
export const listSettlements = (projectId: string) =>
  db.query<SettlementRow>('SELECT * FROM settlements WHERE project_id=? AND deleted_at IS NULL ORDER BY paid_on DESC, created_at DESC', [projectId]);
export async function addSettlement(projectId: string, s: { from: string; to: string; amount: number; paid_on: string; note?: string }) {
  if (s.from === s.to) throw new UserError('پرداخت‌کننده و گیرنده نباید یکی باشند.');
  if (!Number.isInteger(s.amount) || s.amount <= 0 || s.amount > MAX_AMOUNT) throw new UserError('مبلغ را درست وارد کنید.');
  const id = uid();
  await db.tx([S('INSERT INTO settlements (id,project_id,from_partner_id,to_partner_id,amount,paid_on,note,created_at) VALUES (?,?,?,?,?,?,?,?)',
    [id, projectId, s.from, s.to, s.amount, s.paid_on, s.note || null, nowIso()])]);
  return id;
}
export async function softDeleteSettlement(id: string, on: boolean) { await db.tx([S('UPDATE settlements SET deleted_at=? WHERE id=?', [on ? nowIso() : null, id])]); }

export type MoneyState = {
  partners: Partner[]; periods: PeriodRow[]; balances: Balance[]; transfers: Transfer[];
  total: number; paid: number; open: number; openCount: number; settlements: SettlementRow[];
};
/** همه‌ی عددهای پول یک پروژه در یک جا. */
export async function moneyState(projectId: string): Promise<MoneyState> {
  const [partners, periods, exps, settlements] = await Promise.all([
    listPartners(projectId), listPeriods(projectId),
    db.query<{ amount: number; payer_id: string; spent_on: string; status: string }>('SELECT amount,payer_id,spent_on,status FROM expenses WHERE project_id=? AND deleted_at IS NULL', [projectId]),
    listSettlements(projectId),
  ]);
  const paidRows = exps.filter((e) => e.status === 'paid');
  const balances = computeBalances(partners.map((p) => p.id), periods.map((p) => ({ id: p.id, effective_from: p.effective_from, shares: p.shares })), paidRows, settlements);
  const total = exps.reduce((s, e) => s + e.amount, 0);
  const paid = paidRows.reduce((s, e) => s + e.amount, 0);
  return { partners, periods, balances, transfers: transfers(balances), total, paid, open: total - paid, openCount: exps.length - paidRows.length, settlements };
}

/** پیش‌نمایش اثر تغییر دوره‌ها روی مانده‌ها (E34). */
export async function previewBalances(projectId: string, periods: { effective_from: string; shares: Record<string, number> }[]) {
  const [partners, exps, settlements] = await Promise.all([
    listPartners(projectId),
    db.query<{ amount: number; payer_id: string; spent_on: string }>(`SELECT amount,payer_id,spent_on FROM expenses WHERE project_id=? AND deleted_at IS NULL AND status='paid'`, [projectId]),
    listSettlements(projectId),
  ]);
  return computeBalances(partners.map((p) => p.id), periods.map((p, i) => ({ id: String(i), ...p })), exps, settlements);
}
export async function countPaidInRange(projectId: string, from: string, to: string | null) {
  const r = await db.one<{ c: number }>(`SELECT count(*) c FROM expenses WHERE project_id=? AND deleted_at IS NULL AND status='paid' AND spent_on>=? ${to ? 'AND spent_on<?' : ''}`, to ? [projectId, from, to] : [projectId, from]);
  return r?.c ?? 0;
}

export async function categoryTotals(projectId: string) {
  return db.query<{ id: string; label: string; icon: string | null; total: number }>(`
    SELECT o.id, o.label, o.icon, sum(e.amount) total FROM expenses e JOIN options o ON o.id=e.category_id
    WHERE e.project_id=? AND e.deleted_at IS NULL GROUP BY o.id ORDER BY total DESC`, [projectId]);
}
export async function weeklyTotals(projectId: string, weeks = 8) {
  const rows = await db.query<{ spent_on: string; amount: number }>(`SELECT spent_on, amount FROM expenses WHERE project_id=? AND deleted_at IS NULL AND spent_on >= date('now','localtime', ?)`, [projectId, `-${weeks * 7} day`]);
  return rows;
}
