import { ClipboardCheck } from 'lucide-react';
import { daysUntil, faNum, jalaliShort, toman } from '../lib/format';
import { useMut, useQ } from '../lib/q';
import { listExpenses, setExpenseStatus } from '../repo/money';
import type { Expense } from '../repo/types';
import { Avatar, Button, Card, EmptyState, SectionTitle, Tag } from '../ui/kit';
import { useToast } from '../ui/Toast';
import { useProject, useProjectData } from './ProjectLayout';

export function Commitments() {
  const { project, closed } = useProject();
  const { money } = useProjectData(project.id);
  const exps = useQ(['expenses', project.id], () => listExpenses(project.id));
  const { run } = useMut();
  const toast = useToast();
  if (!exps.data) return null;
  const open = exps.data.filter((e) => e.status === 'open');
  if (!open.length) return <EmptyState icon={<ClipboardCheck size={30} />} title="تعهد بازی ندارید">چک‌هایی که می‌دهید و خریدهای نسیه اینجا می‌آیند تا سررسیدشان از دست نرود.</EmptyState>;
  const cheques = open.filter((e) => e.method === 'cheque').sort((a, b) => a.due_date!.localeCompare(b.due_date!));
  const groups: [string, Expense[], 'danger' | 'warning' | 'cheque'][] = [
    ['سررسید گذشته', cheques.filter((e) => daysUntil(e.due_date!) < 0), 'danger'],
    ['این هفته', cheques.filter((e) => { const d = daysUntil(e.due_date!); return d >= 0 && d <= 7; }), 'warning'],
    ['بعداً', cheques.filter((e) => daysUntil(e.due_date!) > 7), 'cheque'],
  ];
  const credits = open.filter((e) => e.method === 'credit');
  const mark = (e: Expense) => run(async () => {
    await setExpenseStatus(e.id, true);
    toast(`«${e.title}» ${e.method === 'cheque' ? 'پاس شد' : 'پرداخت شد'} و در تسویه حساب می‌شود`, () => run(() => setExpenseStatus(e.id, false)));
  });
  const row = (e: Expense, tone: 'danger' | 'warning' | 'cheque') => {
    const p = money?.partners.find((x) => x.id === e.payer_id);
    const d = e.due_date ? daysUntil(e.due_date) : 0;
    return (
      <div key={e.id} className="flex items-center gap-3 py-3" data-testid="commitment">
        {p && <Avatar name={p.name} color={p.color_index} size={34} />}
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{e.title}</div>
          <div className="flex items-center gap-1.5 text-[13px] text-muted">
            <span className="num">{toman(e.amount)}</span>
            {e.method === 'cheque' ? <Tag tone={tone}>{d < 0 ? `${faNum(-d)} روز گذشته` : d === 0 ? 'امروز' : d <= 7 ? `${faNum(d)} روز دیگر` : jalaliShort(e.due_date)}</Tag> : <Tag tone="warning">از {jalaliShort(e.spent_on)}</Tag>}
          </div>
        </div>
        {!closed && <Button size="sm" variant="soft" onClick={() => mark(e)}>{e.method === 'cheque' ? 'پاس شد' : 'پرداخت شد'}</Button>}
      </div>
    );
  };
  return (
    <div>
      {groups.filter(([, l]) => l.length).map(([t, l, tone]) => (
        <section key={t}><SectionTitle>{t} ({faNum(l.length)})</SectionTitle><Card className="divide-y divide-line py-0">{l.map((e) => row(e, tone))}</Card></section>
      ))}
      {credits.length > 0 && <section><SectionTitle>نسیه‌ها ({faNum(credits.length)})</SectionTitle><Card className="divide-y divide-line py-0">{credits.map((e) => row(e, 'warning'))}</Card></section>}
    </div>
  );
}
