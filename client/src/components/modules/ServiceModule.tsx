import React, { useEffect, useState } from 'react';
import { Package, Plus, ShieldCheck, Wrench } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { Badge, DataSourceTag } from '../ui/Badge';
import { Modal } from '../ui/Modal';

interface ServiceData {
  rmas: Array<{ id: string; rma_number: string; customer_name: string; part_number: string; serial_number: string; reason_code: string; triage_route: string; status: string; tracking_number: string | null; created_at: string; is_demo: number }>;
  repairCases: Array<{ id: string; case_number: string; rma_number: string; part_number: string; site_code: string; technician: string; diagnosis: string; quote_usd: number; quote_approved: number; status: string; final_test_result: string | null }>;
  warrantyClaims: Array<{ id: string; claim_number: string; customer_name: string; part_number: string; failure_mode: string; coverage_status: string; claim_amount_usd: number; status: string }>;
  spareParts: Array<{ id: string; part_number: string; name: string; cross_reference: string; available_qty: number; unit_price_usd: number; lead_time_days: number }>;
  eolNotices: Array<{ id: string; notice_number: string; part_number: string; description: string; status: string; ltb_deadline: string; replacement_part: string; storage_program: string }>;
}

export const ServiceModule: React.FC = () => {
  const [data, setData] = useState<ServiceData | null>(null);
  const [tab, setTab] = useState<'rma' | 'repair' | 'warranty' | 'spares' | 'eol'>('rma');
  const [rmaModal, setRmaModal] = useState(false);
  const [customers, setCustomers] = useState<Array<{ id: string; name: string }>>([]);
  const [rmaForm, setRmaForm] = useState({ customer_id: '', part_number: 'FCU-900-ASSY', serial_number: '', reason_code: 'Thermal Intermittent Fault', triage_route: 'Level 3 Avionics Depot' });

  const load = () => {
    apiFetch<ServiceData>('/api/service').then(setData);
  };

  useEffect(() => {
    load();
    apiFetch<{ customers: typeof customers }>('/api/master/lookups').then((r) => setCustomers(r.customers));
  }, []);

  const submitRma = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/service/rmas', { method: 'POST', body: JSON.stringify(rmaForm) });
    setRmaModal(false);
    setRmaForm({ customer_id: '', part_number: 'FCU-900-ASSY', serial_number: '', reason_code: 'Thermal Intermittent Fault', triage_route: 'Level 3 Avionics Depot' });
    load();
  };

  const approveQuote = async (id: string) => {
    await apiFetch(`/api/service/repairs/${id}/approve-quote`, { method: 'PATCH' });
    load();
  };

  if (!data) return <div className="p-6 text-xs text-slate-500">Loading After-Sales Service portal...</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Wrench className="h-5 w-5 text-blue-600" />
            After-Sales Service, RMA, Repair & EOL
          </h2>
          <p className="text-xs text-slate-500">Self-service RMA intake, repair diagnostics & quotes, warranty claims, spare parts & EOL support.</p>
        </div>
        <button
          onClick={() => setRmaModal(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#173a5e] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" /> Request RMA
        </button>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        {[
          { id: 'rma', label: `RMA Requests (${data.rmas.length})`, icon: Package },
          { id: 'repair', label: `Repair Depot (${data.repairCases.length})`, icon: Wrench },
          { id: 'warranty', label: `Warranty Claims (${data.warrantyClaims.length})`, icon: ShieldCheck },
          { id: 'spares', label: `Spare Parts (${data.spareParts.length})`, icon: Package },
          { id: 'eol', label: `EOL & LTB Programs (${data.eolNotices.length})`, icon: ShieldCheck },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition cursor-pointer ${
              tab === t.id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <t.icon className="h-3.5 w-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'rma' && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">RMA #</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Part / Serial</th>
                <th className="px-4 py-3">Reason & Triage</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.rmas.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{r.rma_number}</td>
                  <td className="px-4 py-3">{r.customer_name}</td>
                  <td className="px-4 py-3 font-mono">{r.part_number} <div className="text-[11px] text-slate-500">{r.serial_number}</div></td>
                  <td className="px-4 py-3"><div>{r.reason_code}</div><div className="text-[11px] text-slate-500">{r.triage_route}</div></td>
                  <td className="px-4 py-3"><Badge label={r.status} dot /></td>
                  <td className="px-4 py-3"><DataSourceTag isDemo={r.is_demo} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'repair' && (
        <div className="space-y-3">
          {data.repairCases.map((rc) => (
            <div key={rc.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-slate-900">{rc.case_number}</span>
                  <span className="text-xs text-blue-700 font-medium">({rc.rma_number})</span>
                  <Badge label={rc.status} dot />
                </div>
                <p className="mt-1 text-xs text-slate-700">Diagnosis: {rc.diagnosis}</p>
                <p className="text-[11px] text-slate-500">Site: {rc.site_code} • Technician: {rc.technician} • Quote: ${rc.quote_usd.toFixed(2)}</p>
              </div>
              {!rc.quote_approved && (
                <button
                  onClick={() => approveQuote(rc.id)}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  Approve Repair Quote
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'warranty' && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Claim #</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Part / Failure Mode</th>
                <th className="px-4 py-3">Coverage</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.warrantyClaims.map((w) => (
                <tr key={w.id}>
                  <td className="px-4 py-3 font-semibold">{w.claim_number}</td>
                  <td className="px-4 py-3">{w.customer_name}</td>
                  <td className="px-4 py-3">{w.part_number} — {w.failure_mode}</td>
                  <td className="px-4 py-3"><Badge label={w.coverage_status} /></td>
                  <td className="px-4 py-3 font-semibold">${w.claim_amount_usd.toFixed(2)}</td>
                  <td className="px-4 py-3"><Badge label={w.status} dot /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'spares' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {data.spareParts.map((sp) => (
            <div key={sp.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs text-xs">
              <div className="font-mono font-bold text-slate-900">{sp.part_number}</div>
              <div className="mt-1 font-medium text-slate-700">{sp.name}</div>
              <div className="mt-1 text-slate-500">X-Ref: {sp.cross_reference}</div>
              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
                <span>Stock: <strong>{sp.available_qty}</strong></span>
                <span className="font-bold text-blue-700">${sp.unit_price_usd.toFixed(2)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'eol' && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Notice #</th>
                <th className="px-4 py-3">Part</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">LTB Deadline</th>
                <th className="px-4 py-3">Replacement</th>
                <th className="px-4 py-3">Storage Program</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.eolNotices.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-3 font-semibold">{e.notice_number}</td>
                  <td className="px-4 py-3 font-mono">{e.part_number} <div className="font-sans text-slate-500">{e.description}</div></td>
                  <td className="px-4 py-3"><Badge label={e.status} /></td>
                  <td className="px-4 py-3 font-semibold text-rose-600">{e.ltb_deadline}</td>
                  <td className="px-4 py-3 font-mono">{e.replacement_part}</td>
                  <td className="px-4 py-3">{e.storage_program}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={rmaModal} onClose={() => setRmaModal(false)} title="Submit Self-Service RMA Request">
        <form onSubmit={submitRma} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Customer Account</label>
            <select required value={rmaForm.customer_id} onChange={(e) => setRmaForm({ ...rmaForm, customer_id: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2">
              <option value="">Select Customer...</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Part Number</label>
              <input required value={rmaForm.part_number} onChange={(e) => setRmaForm({ ...rmaForm, part_number: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Serial Number</label>
              <input required value={rmaForm.serial_number} onChange={(e) => setRmaForm({ ...rmaForm, serial_number: e.target.value })} placeholder="SN-FCU-00881" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Reason Code</label>
            <input required value={rmaForm.reason_code} onChange={(e) => setRmaForm({ ...rmaForm, reason_code: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRmaModal(false)} className="rounded-lg border border-slate-200 px-4 py-2">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#0F2942] px-4 py-2 font-semibold text-white">Submit RMA</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
