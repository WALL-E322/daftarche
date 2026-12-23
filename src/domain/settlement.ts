/** محاسبه‌ی سهم، مانده و تسویه با سهم تاریخ‌دار (T12، T13، T17). همه‌ی مبلغ‌ها عدد صحیح تومان. */
export type Period = { id: string; effective_from: string; shares: Record<string, number> }; // partnerId ← share_bp
export type PaidExpense = { amount: number; payer_id: string; spent_on: string };
export type Settlement = { from_partner_id: string; to_partner_id: string; amount: number };
export type Balance = { partnerId: string; fair: number; paid: number; given: number; received: number; balance: number };
export type Transfer = { from: string; to: string; amount: number };

/** دوره‌ی یک تاریخ = دوره با بزرگ‌ترین «از تاریخ» ≤ آن تاریخ. */
export function periodFor(periods: Period[], date: string): Period | undefined {
  let best: Period | undefined;
  for (const p of periods) if (p.effective_from <= date && (!best || p.effective_from > best.effective_from)) best = p;
  return best ?? [...periods].sort((a, b) => a.effective_from.localeCompare(b.effective_from))[0];
}

export function computeBalances(partnerIds: string[], periods: Period[], paid: PaidExpense[], settlements: Settlement[]): Balance[] {
  const fair: Record<string, number> = {}, paidBy: Record<string, number> = {}, given: Record<string, number> = {}, received: Record<string, number> = {};
  for (const id of partnerIds) { fair[id] = 0; paidBy[id] = 0; given[id] = 0; received[id] = 0; }
  for (const e of paid) {
    const per = periodFor(periods, e.spent_on);
    if (per) for (const id of partnerIds) fair[id] += (e.amount * (per.shares[id] ?? 0)) / 10000;
    paidBy[e.payer_id] = (paidBy[e.payer_id] ?? 0) + e.amount;
  }
  for (const s of settlements) {
    given[s.from_partner_id] = (given[s.from_partner_id] ?? 0) + s.amount;
    received[s.to_partner_id] = (received[s.to_partner_id] ?? 0) + s.amount;
  }
  return partnerIds.map((id) => ({
    partnerId: id,
    fair: fair[id], paid: paidBy[id], given: given[id], received: received[id],
    balance: paidBy[id] - fair[id] + given[id] - received[id],
  }));
}

/** کمترین انتقال‌ها، بزرگ به کوچک؛ مانده‌ی کمتر از ۱ تومان صفر است. */
export function transfers(balances: Balance[]): Transfer[] {
  const debt = balances.filter((b) => b.balance <= -1).map((b) => ({ id: b.partnerId, amt: -b.balance })).sort((a, b) => b.amt - a.amt);
  const cred = balances.filter((b) => b.balance >= 1).map((b) => ({ id: b.partnerId, amt: b.balance })).sort((a, b) => b.amt - a.amt);
  const out: Transfer[] = [];
  let i = 0, j = 0;
  while (i < debt.length && j < cred.length) {
    const x = Math.min(debt[i].amt, cred[j].amt);
    const r = Math.round(x);
    if (r > 0) out.push({ from: debt[i].id, to: cred[j].id, amount: r });
    debt[i].amt -= x; cred[j].amt -= x;
    if (debt[i].amt < 1) i++;
    if (cred[j].amt < 1) j++;
  }
  return out;
}

/** هر دوره: جمع ۱۰۰٪ و حداقل دو سهم مثبت (E32). */
export function validatePeriodShares(shares: Record<string, number>): string | null {
  const vals = Object.values(shares);
  const sum = vals.reduce((s, v) => s + v, 0);
  if (vals.some((v) => !Number.isFinite(v) || v < 0)) return 'سهم نامعتبر است.';
  if (sum !== 10000) return `جمع سهم‌ها ${(sum / 100).toLocaleString('fa-IR')}٪ است؛ باید دقیقاً ۱۰۰٪ باشد.`;
  if (vals.filter((v) => v > 0).length < 2) return 'حداقل دو شریک باید سهم بیشتر از صفر داشته باشند.';
  return null;
}
