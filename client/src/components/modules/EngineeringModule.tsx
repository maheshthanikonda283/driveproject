import React, { useEffect, useState } from 'react';
import { Check, Cpu, FileDiff, Layers, Plus } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { Badge, DataSourceTag } from '../ui/Badge';
import { Modal } from '../ui/Modal';

export const EngineeringModule: React.FC = () => {
  const [data, setData] = useState<{
    ecos: Array<{ id: string; eco_number: string; type: string; project_id: string; project_code: string; title: string; reason: string; initiator: string; status: string; priority: string; created_at: string; is_demo: number }>;
    boms: Array<{ id: string; bom_number: string; project_code: string; project_name: string; revision: string; status: string; total_parts: number }>;
    bomItems: Array<{ id: string; part_number: string; description: string; manufacturer: string; qty_per_unit: number; lifecycle_status: string; stock_status: string; alternate_part: string | null }>;
    testRecords: Array<{ id: string; project_code: string; type: string; title: string; owner_name: string; status: string; pass_rate: number | null; updated_at: string }>;
  } | null>(null);
  const [tab, setTab] = useState<'eco' | 'bom' | 'qual'>('eco');
  const [ecoModal, setEcoModal] = useState(false);
  const [projects, setProjects] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [ecoForm, setEcoForm] = useState({ eco_number: '', type: 'ECO', project_id: '', title: '', reason: '', priority: 'High' });

  const load = () => {
    apiFetch<typeof data>('/api/programs/engineering/overview').then(setData);
  };

  useEffect(() => {
    load();
    apiFetch<{ projects: typeof projects }>('/api/master/lookups').then((r) => setProjects(r.projects));
  }, []);

  const handleCreateEco = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/programs/engineering/ecos', { method: 'POST', body: JSON.stringify(ecoForm) });
    setEcoModal(false);
    setEcoForm({ eco_number: '', type: 'ECO', project_id: '', title: '', reason: '', priority: 'High' });
    load();
  };

  const approveEco = async (id: string) => {
    await apiFetch(`/api/programs/engineering/ecos/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'Approved' }) });
    load();
  };

  if (!data) return <div className="p-6 text-xs text-slate-500">Loading Engineering & NPI workspace...</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-blue-600" />
            Engineering & NPI Management
          </h2>
          <p className="text-xs text-slate-500">ECO/ECR change control, interactive BOMs, component lifecycle, FAI & PPAP qualification.</p>
        </div>
        <button
          onClick={() => setEcoModal(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#173a5e] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" /> New ECO / ECR
        </button>
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        {[
          { id: 'eco', label: `ECO / ECR Change Control (${data.ecos.length})`, icon: FileDiff },
          { id: 'bom', label: `Interactive BOM & Availability (${data.bomItems.length})`, icon: Layers },
          { id: 'qual', label: `FAI, PPAP & Qualification (${data.testRecords.length})`, icon: Check },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs font-semibold transition cursor-pointer ${
              tab === t.id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <t.icon className="h-3.5 w-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'eco' && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Change #</th>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Title & Reason</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.ecos.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{e.eco_number}</td>
                  <td className="px-4 py-3 font-medium text-blue-700">{e.project_code}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{e.title}</div>
                    <div className="text-slate-500">{e.reason}</div>
                  </td>
                  <td className="px-4 py-3"><Badge label={e.priority} /></td>
                  <td className="px-4 py-3"><Badge label={e.status} dot /></td>
                  <td className="px-4 py-3"><DataSourceTag isDemo={e.is_demo} /></td>
                  <td className="px-4 py-3 text-right">
                    {e.status === 'Review' && (
                      <button
                        onClick={() => approveEco(e.id)}
                        className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                      >
                        Approve
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'bom' && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Part Number</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Manufacturer</th>
                <th className="px-4 py-3">Qty</th>
                <th className="px-4 py-3">Lifecycle</th>
                <th className="px-4 py-3">Availability</th>
                <th className="px-4 py-3">Alternate Part</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.bomItems.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900">{b.part_number}</td>
                  <td className="px-4 py-3 text-slate-700">{b.description}</td>
                  <td className="px-4 py-3 text-slate-600">{b.manufacturer}</td>
                  <td className="px-4 py-3">{b.qty_per_unit}</td>
                  <td className="px-4 py-3"><Badge label={b.lifecycle_status} /></td>
                  <td className="px-4 py-3"><Badge label={b.stock_status} dot /></td>
                  <td className="px-4 py-3 font-mono text-slate-500">{b.alternate_part || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'qual' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {data.testRecords.map((t) => (
            <div key={t.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[11px] font-semibold uppercase text-blue-600">{t.project_code} • {t.type}</span>
                  <h4 className="mt-0.5 text-sm font-semibold text-slate-900">{t.title}</h4>
                  <p className="mt-1 text-xs text-slate-500">Owner: {t.owner_name} • Updated: {t.updated_at}</p>
                </div>
                <Badge label={t.status} dot />
              </div>
              {t.pass_rate !== null && (
                <div className="mt-3 flex items-center justify-between text-xs border-t border-slate-100 pt-2">
                  <span className="text-slate-500">Verification Pass Rate</span>
                  <span className="font-bold text-slate-900">{t.pass_rate}%</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={ecoModal} onClose={() => setEcoModal(false)} title="Initiate Engineering Change (ECO / ECR)">
        <form onSubmit={handleCreateEco} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">ECO / ECR Number</label>
              <input required value={ecoForm.eco_number} onChange={(e) => setEcoForm({ ...ecoForm, eco_number: e.target.value })} placeholder="ECO-2026-099" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Type</label>
              <select value={ecoForm.type} onChange={(e) => setEcoForm({ ...ecoForm, type: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                <option value="ECO">ECO (Engineering Change Order)</option>
                <option value="ECR">ECR (Engineering Change Request)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Project</label>
            <select required value={ecoForm.project_id} onChange={(e) => setEcoForm({ ...ecoForm, project_id: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2">
              <option value="">Select Project...</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Title</label>
            <input required value={ecoForm.title} onChange={(e) => setEcoForm({ ...ecoForm, title: e.target.value })} placeholder="Approve alternate connector" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Justification / Reason</label>
            <input value={ecoForm.reason} onChange={(e) => setEcoForm({ ...ecoForm, reason: e.target.value })} placeholder="Lead-time reduction" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEcoModal(false)} className="rounded-lg border border-slate-200 px-4 py-2">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#0F2942] px-4 py-2 font-semibold text-white">Submit Change</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
