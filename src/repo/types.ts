export type Project = {
  id: string; name: string; address: string | null; area_m2: number | null; start_date: string | null; budget: number;
  city_name: string | null; city_region: string | null; lat: number | null; lon: number | null;
  closed_at: string | null; closing_note: string | null; coop_type: string;
  created_at: string; updated_at: string; archived_at: string | null;
};
export type ListKey = 'category' | 'party_role' | 'delay_reason' | 'unit';
export type Option = { id: string; project_id: string | null; list_key: ListKey; label: string; icon: string | null; system_key: string | null; sort: number; archived_at: string | null; used?: number };
export type Partner = { id: string; project_id: string; name: string; color_index: number; sort: number };
export type Party = { id: string; project_id: string; name: string; role_id: string; phone: string | null; note: string | null; archived_at: string | null; used?: number };
export type Method = 'cash' | 'cheque' | 'credit';
export type Expense = {
  id: string; project_id: string; amount: number; title: string; category_id: string; payer_id: string; party_id: string | null;
  method: Method; due_date: string | null; status: 'paid' | 'open'; spent_on: string; note: string | null; settled_at: string | null;
  created_at: string; updated_at: string; deleted_at: string | null; has_receipt?: number;
};
export type SettlementRow = { id: string; project_id: string; from_partner_id: string; to_partner_id: string; amount: number; paid_on: string; note: string | null; created_at: string; deleted_at: string | null };
export type PeriodRow = { id: string; project_id: string; effective_from: string; note: string | null; shares: Record<string, number> };
export type Stage = { id: string; project_id: string; title: string; sort: number; items: PlanItem[] };
export type PlanItem = { id: string; stage_id: string; title: string; target_date: string | null; note: string | null; done_at: string | null; sort: number };
export type SiteLog = { id: string; project_id: string; log_date: string; workers: number; done: string | null; issues: string | null; delayed: number; delay_reason_id: string | null; weather_json: string | null };
export type InventoryItem = { id: string; name: string; qty: number; unit_id: string; place: string | null; note: string | null; updated_at: string; unit_label?: string };
