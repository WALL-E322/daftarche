import { Archive, ArrowDown, ArrowUp, ArchiveRestore, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { CATEGORY_ICONS } from '../domain/defaults';
import { faNum } from '../lib/format';
import { useMut, useQ } from '../lib/q';
import { addOption, archiveOption, listOptions, moveOption, renameOption, setOptionIcon } from '../repo/projects';
import type { ListKey, Option } from '../repo/types';
import { CatIcon } from './icons';
import { Alert, Button, Card, ErrorText, Input, Label, Tag, cx } from './kit';
import { Sheet } from './Sheet';
import { useToast } from './Toast';

/** ویرایش یک فهرست کشویی: افزودن، تغییر نام، ترتیب، بایگانی (۶-۴، E8 تا E10). */
export function ListEditor({ projectId, listKey, title, disabled }: { projectId: string | null; listKey: ListKey; title: string; disabled?: boolean }) {
  const list = useQ(['options', projectId, listKey, 'all'], () => listOptions(projectId, listKey, true));
  const { run, error } = useMut();
  const toast = useToast();
  const [edit, setEdit] = useState<Option | 'new' | null>(null);
  const active = (list.data ?? []).filter((o) => !o.archived_at);
  const archived = (list.data ?? []).filter((o) => o.archived_at);
  return (
    <div>
      <Card className="divide-y divide-line px-3 py-0">
        {active.map((o, i) => (
          <div key={o.id} className="flex items-center gap-2 py-2" data-testid={`opt-${listKey}`}>
            {listKey === 'category' && <span className="grid size-9 place-items-center rounded-lg bg-brand-soft text-brand"><CatIcon name={o.icon} size={18} /></span>}
            <span className="flex-1">{o.label}{o.system_key === 'material' || o.system_key === 'other' ? <span className="ms-1 text-xs text-muted">(سیستمی)</span> : null}</span>
            {o.used ? <span className="text-xs text-muted">{faNum(o.used)} مورد</span> : null}
            {!disabled && <>
              <button aria-label="بالا" disabled={i === 0} onClick={() => run(() => moveOption(active, i, -1))} className="grid size-9 place-items-center rounded-full text-muted disabled:opacity-25"><ArrowUp size={16} /></button>
              <button aria-label="پایین" disabled={i === active.length - 1} onClick={() => run(() => moveOption(active, i, 1))} className="grid size-9 place-items-center rounded-full text-muted disabled:opacity-25"><ArrowDown size={16} /></button>
              <button aria-label={`ویرایش ${o.label}`} onClick={() => setEdit(o)} className="grid size-9 place-items-center rounded-full text-muted"><Pencil size={16} /></button>
              <button aria-label={`بایگانی ${o.label}`} onClick={() => run(async () => { await archiveOption(o, true); toast(o.used ? `«${o.label}» بایگانی شد؛ روی ${faNum(o.used)} مورد قبلی می‌ماند` : `«${o.label}» حذف شد`); })} className="grid size-9 place-items-center rounded-full text-muted"><Archive size={16} /></button>
            </>}
          </div>
        ))}
        {!disabled && <button onClick={() => setEdit('new')} className="flex w-full items-center gap-2 py-3 text-sm text-brand"><Plus size={16} />افزودن به «{title}»</button>}
      </Card>
      {archived.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-muted">بایگانی‌شده:
          {archived.map((o) => <button key={o.id} disabled={disabled} onClick={() => run(() => archiveOption(o, false))} className="inline-flex items-center gap-1"><Tag><ArchiveRestore size={12} />{o.label}</Tag></button>)}
        </div>
      )}
      {error && <div className="mt-2"><Alert tone="danger">{error}</Alert></div>}
      <OptionSheet value={edit} projectId={projectId} listKey={listKey} onClose={() => setEdit(null)} />
    </div>
  );
}

function OptionSheet({ value, projectId, listKey, onClose }: { value: Option | 'new' | null; projectId: string | null; listKey: ListKey; onClose: () => void }) {
  const { run, error, setError } = useMut();
  const [label, setLabel] = useState('');
  const [icon, setIcon] = useState('Package');
  const [last, setLast] = useState<typeof value>(null);
  if (value !== last) { setLast(value); setLabel(value && value !== 'new' ? value.label : ''); setIcon(value && value !== 'new' ? value.icon ?? 'Package' : 'Package'); setError(null); }
  const save = () => run(async () => {
    if (value === 'new') await addOption(projectId, listKey, label, listKey === 'category' ? icon : undefined);
    else if (value) { await renameOption(value, label); if (listKey === 'category') await setOptionIcon(value.id, icon); }
    onClose();
  });
  return (
    <Sheet open={!!value} onClose={onClose} title={value === 'new' ? 'مقدار تازه' : 'ویرایش مقدار'} footer={<Button block onClick={save}>ذخیره</Button>}>
      <Label htmlFor="olabel">نام</Label><Input id="olabel" autoFocus value={label} maxLength={30} onChange={(e) => setLabel(e.target.value)} />
      {value && value !== 'new' && value.used ? <p className="mt-1.5 text-[13px] text-muted">تغییر نام روی {faNum(value.used)} مورد قبلی هم دیده می‌شود.</p> : null}
      {listKey === 'category' && <>
        <Label>آیکون</Label>
        <div className="grid grid-cols-6 gap-2">
          {CATEGORY_ICONS.map((n) => <button key={n} type="button" aria-label={n} onClick={() => setIcon(n)} className={cx('grid h-12 place-items-center rounded-xl border-[1.5px]', icon === n ? 'border-brand bg-brand-soft text-brand' : 'border-line bg-white')}><CatIcon name={n} /></button>)}
        </div>
      </>}
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}
