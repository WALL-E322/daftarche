import { Database, Download, Sparkles, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../db/client';
import type { InitInfo } from '../db/protocol';
import { todayISO } from '../lib/format';
import { shareOrDownload } from '../lib/image';
import { useMut } from '../lib/q';
import { addSampleProject } from '../repo/sample';
import { Alert, Button, Card, Input, Label, SectionTitle } from '../ui/kit';
import { ListEditor } from '../ui/ListEditor';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { TopBar } from '../ui/TopBar';

export function AppSettings({ dbInfo }: { dbInfo: InitInfo }) {
  const nav = useNavigate();
  const toast = useToast();
  const { run, error } = useMut();
  const file = useRef<HTMLInputElement>(null);
  const [wipe, setWipe] = useState(false);
  const [typed, setTyped] = useState('');
  const backup = () => run(async () => {
    const bytes = await db.export();
    await shareOrDownload(new Blob([bytes as BlobPart], { type: 'application/vnd.sqlite3' }), `daftarche-${todayISO()}.sqlite`, 'پشتیبان دفترچه‌ی ساخت');
    toast('فایل پشتیبان ساخته شد');
  });
  const restore = (f?: File) => f && run(async () => {
    if (!confirm('این فایل جای همه‌ی داده‌های فعلی را می‌گیرد. ادامه می‌دهید؟')) return;
    try { await db.import(new Uint8Array(await f.arrayBuffer())); }
    catch (e) {
      const m = (e as Error).message;
      throw new Error(m === 'newer-schema' ? 'این فایل از نسخه‌ی جدیدتر اپ است.' : 'این فایل پشتیبان دفترچه نیست یا خراب است. داده‌های فعلی دست نخورد.');
    }
    toast('بازگردانی شد'); nav('/');
  });
  return (
    <div className="pb-16">
      <TopBar title="تنظیمات برنامه" back="/" />
      <div className="px-4">
        <SectionTitle>پشتیبان‌گیری</SectionTitle>
        <Card className="space-y-2">
          <p className="text-[15px] text-muted">همه‌ی اطلاعات فقط روی همین گوشی است. هر وقت خواستید یک فایل پشتیبان بگیرید و جای امنی (مثلاً پیام‌های ذخیره‌شده‌ی پیام‌رسان) نگه دارید.</p>
          <Button block onClick={backup}><Download size={18} />گرفتن فایل پشتیبان</Button>
          <Button block variant="outline" onClick={() => file.current?.click()}><Upload size={18} />بازگرداندن از فایل</Button>
          <input ref={file} type="file" accept=".sqlite,.sqlite3,.db,application/octet-stream,application/vnd.sqlite3" hidden onChange={(e) => restore(e.target.files?.[0])} data-testid="restore-input" />
          {error && <Alert tone="danger">{error}</Alert>}
        </Card>
        <SectionTitle>واحدها (برای مانده‌ی مصالح)</SectionTitle>
        <ListEditor projectId={null} listKey="unit" title="واحدها" />
        <SectionTitle>داده‌ها</SectionTitle>
        <Card className="space-y-2">
          <Button block variant="soft" onClick={() => run(async () => { const id = await addSampleProject(); nav(`/p/${id}`); })}><Sparkles size={18} />افزودن پروژه‌ی نمونه</Button>
          <Button block variant="danger" onClick={() => { setTyped(''); setWipe(true); }}><Trash2 size={18} />پاک کردن همه‌چیز</Button>
        </Card>
        <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-muted"><Database size={14} />SQLite {dbInfo.sqlite} · {dbInfo.mode === 'opfs' ? 'ذخیره‌ی دائمی (OPFS)' : 'حافظه‌ی موقت'} · نسخه‌ی ۰٫۲</p>
      </div>
      <Sheet open={wipe} onClose={() => setWipe(false)} title="پاک کردن همه‌چیز" footer={
        <Button block variant="danger" disabled={typed.trim() !== 'پاک کن'} onClick={() => run(async () => {
          await db.tx(['receipts', 'settlements', 'expenses', 'site_logs', 'parties', 'inventory', 'weather_cache', 'settings'].map((t) => ({ sql: `DELETE FROM ${t}` })).concat([{ sql: 'DELETE FROM projects' }, { sql: 'DELETE FROM options WHERE project_id IS NOT NULL' }]));
          setWipe(false); nav('/'); toast('همه‌چیز پاک شد');
        })}>پاک کن</Button>}>
        <p>همه‌ی پروژه‌ها، خرج‌ها و تنظیمات برای همیشه پاک می‌شوند. برای تایید بنویسید «پاک کن».</p>
        <Label htmlFor="wipe">تایید</Label><Input id="wipe" value={typed} onChange={(e) => setTyped(e.target.value)} />
      </Sheet>
    </div>
  );
}
