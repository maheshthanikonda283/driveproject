import React, { useEffect, useState } from 'react';
import { ClipboardList, FileCheck2, Plus, ShieldAlert, TrendingUp } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiFetch } from '../../services/api';
import { Badge, DataSourceTag } from '../ui/Badge';
import { Modal } from '../ui/Modal';

interface QualityData {
  complianceDocs: Array<{ id: string; doc_number: string; title: string; standard: string; site_code: string; version: string; status: string; expiry_date: string; owner_name: string }>;
  ncrs: Array<{ id: string; ncr_number: string; title: string; site_code: string; project_code: string | null; severity: string; status: string; defect_mode: string; qty_affected: number; containment_action: string; root_cause_5why: string; fishbone_category: string; created_at: string; is_demo: number }>;
  capas: Array<{ id: string; capa_number: string; ncr_number: string | null; title: string; site_code: string; owner_name: string; status: string; eight_d_stage: string; due_date: string; effectiveness_verified: number; is_demo: number }>;
  audits: Array<{ id: string; audit_code: string; title: string; standard: string; site_code: string; audit_type: string; scheduled_date: string; status: string; findings_count: number; lead_auditor: string }>;
  spcMetrics: Array<{ id: string; line_code: string; parameter_name: string; sample_time: string; measured_value: number; ucl: number; lcl: number; nominal: number; cpk: number; out_of_control: number }>;
}

export const QualityModule: React.FC<{ refreshKey?: number }> = ({ refreshKey = 0 }) => {
  const [data, setData] = useState<QualityData | null>(null);
  const [tab, setTab] = useState<'ncr' | 'capa' | 'spc' | 'compliance' | 'audits'>('ncr');
  const [ncrModal, setNcrModal] = useState(false);
  const [sites, setSites] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [ncrForm, setNcrForm] = useState({ title: '', site_id: 'site-gdl', severity: 'Major', defect_mode: '', qty_affected: 5, containment_action: '', root_cause_5why: '', fishbone_category: 'Process' });

  const load = () => {
    apiFetch<QualityData>('/api/quality').then(setData);
  };

  useEffect(() => {
    load();
    apiFetch<{ sites: typeof sites }>('/api/master/lookups').then((r) => setSites(r.sites));
  }, [refreshKey]);

  const handleCreateNcr = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/quality/ncrs', { method: 'POST', body: JSON.stringify(ncrForm) });
    setNcrModal(false);
    setNcrForm({ title: '', site_id: 'site-gdl', severity: 'Major', defect_mode: '', qty_affected: 5, containment_action: '', root_cause_5why: '', fishbone_category: 'Process' });
    load();
  };

  const verifyCapa = async (id: string) => {
    await apiFetch(`/api/quality/capas/${id}/verify`, { method: 'PATCH' });
    load();
  };

  if (!data) return <div className="p-6 text-xs text-slate-500">Loading Quality Management System...</div>;

  const spcChartData = data.spcMetrics.filter((s) => s.line_code === 'GDL-INV-02');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-blue-600" />
            Quality Management & Compliance (QMS)
          </h2>
          <p className="text-xs text-slate-500">ISO/IATF/AS/NADCAP/FDA compliance, NCR/5-Why/Fishbone, 8D CAPA, SPC Control Charts & Audits.</p>
        </div>
        <button
          onClick={() => setNcrModal(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#173a5e] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" /> Log New NCR
        </button>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        {[
          { id: 'ncr', label: `NCR & 5-Why / Fishbone (${data.ncrs.length})`, icon: ShieldAlert },
          { id: 'capa', label: `8D CAPA Workflows (${data.capas.length})`, icon: ClipboardList },
          { id: 'spc', label: 'SPC & Cp/Cpk Control Charts', icon: TrendingUp },
          { id: 'compliance', label: `Certifications & Libraries (${data.complianceDocs.length})`, icon: FileCheck2 },
          { id: 'audits', label: `Audits, Calibration & Gage R&R (${data.audits.length})`, icon: ClipboardList },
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

      {tab === 'ncr' && (
        <div className="space-y-3">
          {data.ncrs.map((n) => (
            <div key={n.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm">{n.ncr_number}</span>
                    <Badge label={n.severity} />
                    <Badge label={n.status} dot />
                    <DataSourceTag isDemo={n.is_demo} />
                  </div>
                  <h4 className="mt-1 text-sm font-semibold text-slate-800">{n.title}</h4>
                  <p className="text-xs text-slate-500">Site: {n.site_code} • Mode: {n.defect_mode} • Affected Qty: {n.qty_affected} • Fishbone: {n.fishbone_category}</p>
                </div>
                <span className="text-xs text-slate-400">{n.created_at}</span>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 rounded-lg bg-slate-50 p-3 text-xs border border-slate-100">
                <div><strong className="text-slate-700">Containment:</strong> {n.containment_action}</div>
                <div><strong className="text-slate-700">5-Why Root Cause:</strong> {n.root_cause_5why}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'capa' && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">CAPA #</th>
                <th className="px-4 py-3">Linked NCR</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">8D Stage</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.capas.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{c.capa_number}</td>
                  <td className="px-4 py-3 text-blue-700 font-medium">{c.ncr_number || '—'}</td>
                  <td className="px-4 py-3 text-slate-700">{c.title}</td>
                  <td className="px-4 py-3 text-slate-600">{c.eight_d_stage}</td>
                  <td className="px-4 py-3"><Badge label={c.status} dot /></td>
                  <td className="px-4 py-3 text-slate-600">{c.due_date}</td>
                  <td className="px-4 py-3 text-right">
                    {!c.effectiveness_verified ? (
                      <button
                        onClick={() => verifyCapa(c.id)}
                        className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                      >
                        Verify & Close 8D
                      </button>
                    ) : (
                      <span className="text-[11px] font-semibold text-emerald-700">Verified</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'spc' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">SPC Control Chart — GDL-INV-02 (SiC Void Area %)</h3>
              <p className="text-xs text-slate-500">UCL: 15.0% • Nominal: 6.0% • Out-of-Control Alert triggered at 13:00 (16.8%, Cpk 0.89)</p>
            </div>
            <Badge label="Out of Control Alert" tone="red" dot />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={spcChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="sample_time" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 20]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <ReferenceLine y={15} stroke="#ef4444" strokeDasharray="4 4" label="UCL (15%)" />
                <ReferenceLine y={6} stroke="#10b981" strokeDasharray="4 4" label="Nominal (6%)" />
                <Line type="monotone" dataKey="measured_value" stroke="#1d4ed8" strokeWidth={2.5} dot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {tab === 'compliance' && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Doc #</th>
                <th className="px-4 py-3">Standard</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Site</th>
                <th className="px-4 py-3">Version</th>
                <th className="px-4 py-3">Expiry</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.complianceDocs.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{d.doc_number}</td>
                  <td className="px-4 py-3 font-medium text-blue-700">{d.standard}</td>
                  <td className="px-4 py-3 text-slate-700">{d.title}</td>
                  <td className="px-4 py-3">{d.site_code}</td>
                  <td className="px-4 py-3">{d.version}</td>
                  <td className="px-4 py-3 text-slate-600">{d.expiry_date}</td>
                  <td className="px-4 py-3"><Badge label={d.status} dot /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'audits' && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Standard</th>
                <th className="px-4 py-3">Site</th>
                <th className="px-4 py-3">Scheduled</th>
                <th className="px-4 py-3">Findings</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.audits.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{a.audit_code}</td>
                  <td className="px-4 py-3">{a.audit_type}</td>
                  <td className="px-4 py-3 text-slate-700">{a.title}</td>
                  <td className="px-4 py-3 text-blue-700">{a.standard}</td>
                  <td className="px-4 py-3">{a.site_code}</td>
                  <td className="px-4 py-3">{a.scheduled_date}</td>
                  <td className="px-4 py-3 font-semibold">{a.findings_count}</td>
                  <td className="px-4 py-3"><Badge label={a.status} dot /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={ncrModal} onClose={() => setNcrModal(false)} title="Log Non-Conformance Report (NCR)">
        <form onSubmit={handleCreateNcr} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">NCR Title</label>
            <input required value={ncrForm.title} onChange={(e) => setNcrForm({ ...ncrForm, title: e.target.value })} placeholder="Solder bridge detected on U12" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Site</label>
              <select value={ncrForm.site_id} onChange={(e) => setNcrForm({ ...ncrForm, site_id: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2 py-2">
                {sites.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Severity</label>
              <select value={ncrForm.severity} onChange={(e) => setNcrForm({ ...ncrForm, severity: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2 py-2">
                <option value="Minor">Minor</option>
                <option value="Major">Major</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Qty Affected</label>
              <input type="number" value={ncrForm.qty_affected} onChange={(e) => setNcrForm({ ...ncrForm, qty_affected: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2 py-2" />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Defect Mode</label>
            <input required value={ncrForm.defect_mode} onChange={(e) => setNcrForm({ ...ncrForm, defect_mode: e.target.value })} placeholder="Solder Bridge" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Containment Action</label>
            <input value={ncrForm.containment_action} onChange={(e) => setNcrForm({ ...ncrForm, containment_action: e.target.value })} placeholder="Quarantine lot and 100% AOI screen" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setNcrModal(false)} className="rounded-lg border border-slate-200 px-4 py-2">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#0F2942] px-4 py-2 font-semibold text-white">Submit NCR</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
