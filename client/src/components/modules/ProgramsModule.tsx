import React, { useEffect, useState } from 'react';
import { ArrowLeft, Download, FolderKanban, Plus, Search } from 'lucide-react';
import { apiFetch, exportToCsv } from '../../services/api';
import { Badge, DataSourceTag } from '../ui/Badge';
import { Modal } from '../ui/Modal';

interface ProjectRow {
  id: string;
  code: string;
  name: string;
  program_id: string;
  program_name: string;
  customer_id: string;
  customer_name: string;
  site_id: string;
  site_name: string;
  site_code: string;
  owner_name: string;
  stage_gate: string;
  health: 'Green' | 'Yellow' | 'Red';
  planned_progress: number;
  actual_progress: number;
  start_date: string;
  target_date: string;
  critical_path: string;
  delay_reason: string | null;
  fai_status: string;
  ppap_status: string;
  is_demo: number;
}

interface ProjectDetail {
  project: ProjectRow;
  milestones: Array<{ id: string; name: string; gate: string; owner_name: string; planned_date: string; actual_date: string | null; status: string; progress: number }>;
  boms: Array<{ id: string; bom_number: string; revision: string; status: string; total_parts: number }>;
  bomItems: Array<{ id: string; part_number: string; description: string; manufacturer: string; qty_per_unit: number; lifecycle_status: string; stock_status: string; alternate_part: string | null }>;
  ecos: Array<{ id: string; eco_number: string; type: string; title: string; status: string; priority: string; created_at: string }>;
  testRecords: Array<{ id: string; type: string; title: string; owner_name: string; status: string; pass_rate: number | null; updated_at: string }>;
  documents: Array<{ id: string; doc_code: string; title: string; category: string; revision: string; approval_status: string }>;
}

export const ProgramsModule: React.FC = () => {
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [search, setSearch] = useState('');
  const [healthFilter, setHealthFilter] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ProjectDetail | null>(null);
  const [detailTab, setDetailTab] = useState<'gantt' | 'bom' | 'eco' | 'evidence'>('gantt');
  const [createOpen, setCreateOpen] = useState(false);
  const [lookups, setLookups] = useState<{ programs: Array<{ id: string; name: string }>; customers: Array<{ id: string; name: string }>; sites: Array<{ id: string; name: string }> }>({ programs: [], customers: [], sites: [] });
  const [form, setForm] = useState({ code: '', name: '', program_id: '', customer_id: '', site_id: '', stage_gate: 'Gate 1 - Concept', health: 'Green', critical_path: '' });

  const loadProjects = () => {
    const qs = new URLSearchParams();
    if (healthFilter) qs.set('health', healthFilter);
    if (search) qs.set('search', search);
    apiFetch<{ projects: ProjectRow[] }>(`/api/programs?${qs.toString()}`).then((r) => setProjects(r.projects));
  };

  useEffect(() => {
    loadProjects();
    apiFetch<typeof lookups>('/api/master/lookups').then(setLookups);
  }, [healthFilter]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    apiFetch<ProjectDetail>(`/api/programs/${selectedId}`).then(setDetail);
  }, [selectedId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/programs', { method: 'POST', body: JSON.stringify(form) });
    setCreateOpen(false);
    setForm({ code: '', name: '', program_id: '', customer_id: '', site_id: '', stage_gate: 'Gate 1 - Concept', health: 'Green', critical_path: '' });
    loadProjects();
  };

  if (selectedId && detail) {
    const p = detail.project;
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => setSelectedId(null)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Portfolio
          </button>
          <div className="flex items-center gap-2">
            <Badge label={p.health} dot />
            <DataSourceTag isDemo={p.is_demo} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-blue-600">{p.program_name}</span>
              <h2 className="mt-1 text-xl font-bold text-slate-900">{p.code} — {p.name}</h2>
              <p className="mt-1 text-xs text-slate-500">
                Customer: <strong className="text-slate-700">{p.customer_name}</strong> • Site: <strong className="text-slate-700">{p.site_name}</strong> • Owner: <strong className="text-slate-700">{p.owner_name}</strong>
              </p>
            </div>
            <div className="text-right text-xs">
              <div className="text-slate-500">Stage-Gate</div>
              <div className="font-semibold text-slate-900">{p.stage_gate}</div>
              <div className="mt-1 text-slate-500">FAI: <strong>{p.fai_status}</strong> • PPAP: <strong>{p.ppap_status}</strong></div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 rounded-lg bg-slate-50 p-3.5 border border-slate-200 text-xs">
            <div>
              <span className="text-slate-500">Planned vs Actual Progress</span>
              <div className="mt-1 font-semibold text-slate-900">{p.actual_progress}% Actual / {p.planned_progress}% Planned</div>
            </div>
            <div>
              <span className="text-slate-500">Critical Path</span>
              <div className="mt-1 font-semibold text-slate-900">{p.critical_path}</div>
            </div>
            <div>
              <span className="text-slate-500">Delay / Risk Reason</span>
              <div className={`mt-1 font-semibold ${p.delay_reason ? 'text-rose-600' : 'text-emerald-700'}`}>
                {p.delay_reason || 'No active schedule blockers'}
              </div>
            </div>
          </div>
        </div>

        {/* Drill-down Tabs */}
        <div className="flex gap-2 border-b border-slate-200">
          {[
            { id: 'gantt', label: `Milestones & Gantt (${detail.milestones.length})` },
            { id: 'bom', label: `BOM & Components (${detail.bomItems.length})` },
            { id: 'eco', label: `ECO / ECR (${detail.ecos.length})` },
            { id: 'evidence', label: `FAI / PPAP & Docs (${detail.testRecords.length + detail.documents.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setDetailTab(t.id as typeof detailTab)}
              className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition cursor-pointer ${
                detailTab === t.id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {detailTab === 'gantt' && (
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Gantt-Style Stage-Gate Timeline</h3>
            {detail.milestones.length === 0 ? (
              <p className="text-xs text-slate-500">No milestones logged yet for this project.</p>
            ) : (
              <div className="space-y-3">
                {detail.milestones.map((m) => (
                  <div key={m.id} className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3 rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                    <div className="sm:col-span-4">
                      <div className="text-xs font-semibold text-slate-900">{m.name}</div>
                      <div className="text-[11px] text-slate-500">{m.gate} • Owner: {m.owner_name}</div>
                    </div>
                    <div className="sm:col-span-5">
                      <div className="h-3 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            m.status === 'Completed' ? 'bg-emerald-500' : m.status === 'Delayed' ? 'bg-rose-500' : m.status === 'At Risk' ? 'bg-amber-500' : 'bg-blue-600'
                          }`}
                          style={{ width: `${m.progress}%` }}
                        />
                      </div>
                      <div className="mt-1 flex justify-between text-[10px] text-slate-500">
                        <span>Planned: {m.planned_date}</span>
                        <span>{m.actual_date ? `Actual: ${m.actual_date}` : `${m.progress}% complete`}</span>
                      </div>
                    </div>
                    <div className="sm:col-span-3 text-right">
                      <Badge label={m.status} dot />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {detailTab === 'bom' && (
          <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Part Number</th>
                  <th className="px-4 py-2.5">Description</th>
                  <th className="px-4 py-2.5">Mfr</th>
                  <th className="px-4 py-2.5">Qty/Unit</th>
                  <th className="px-4 py-2.5">Lifecycle</th>
                  <th className="px-4 py-2.5">Stock</th>
                  <th className="px-4 py-2.5">Approved Alternate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {detail.bomItems.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-slate-900">{b.part_number}</td>
                    <td className="px-4 py-2.5 text-slate-700">{b.description}</td>
                    <td className="px-4 py-2.5 text-slate-600">{b.manufacturer}</td>
                    <td className="px-4 py-2.5">{b.qty_per_unit}</td>
                    <td className="px-4 py-2.5"><Badge label={b.lifecycle_status} /></td>
                    <td className="px-4 py-2.5"><Badge label={b.stock_status} /></td>
                    <td className="px-4 py-2.5 font-mono text-slate-500">{b.alternate_part || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {detailTab === 'eco' && (
          <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">ECO/ECR #</th>
                  <th className="px-4 py-2.5">Title</th>
                  <th className="px-4 py-2.5">Priority</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {detail.ecos.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{e.eco_number}</td>
                    <td className="px-4 py-2.5 text-slate-700">{e.title}</td>
                    <td className="px-4 py-2.5"><Badge label={e.priority} /></td>
                    <td className="px-4 py-2.5"><Badge label={e.status} /></td>
                    <td className="px-4 py-2.5 text-slate-500">{e.created_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {detailTab === 'evidence' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <h4 className="text-xs font-semibold uppercase text-slate-500 mb-3">Test Plans, FAI & PPAP Evidence</h4>
              <div className="space-y-2">
                {detail.testRecords.map((t) => (
                  <div key={t.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">{t.title}</div>
                      <div className="text-slate-500">{t.type} • Owner: {t.owner_name}</div>
                    </div>
                    <Badge label={t.status} />
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <h4 className="text-xs font-semibold uppercase text-slate-500 mb-3">Controlled Engineering Documents</h4>
              <div className="space-y-2">
                {detail.documents.map((d) => (
                  <div key={d.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">{d.doc_code} — {d.title}</div>
                      <div className="text-slate-500">{d.category} • {d.revision}</div>
                    </div>
                    <Badge label={d.approval_status} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <FolderKanban className="h-5 w-5 text-blue-600" />
            Program & Project Portfolio
          </h2>
          <p className="text-xs text-slate-500">Click any project row to open its full NPI stage-gate, Gantt, BOM, ECO & FAI drill-down.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => exportToCsv('factoryiq_projects.csv', projects as unknown as Record<string, unknown>[])}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#173a5e] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> New Project
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by project code, name, or program..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadProjects()}
            className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>
        <select
          value={healthFilter}
          onChange={(e) => setHealthFilter(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700"
        >
          <option value="">All Health Statuses</option>
          <option value="Green">Green (On Track)</option>
          <option value="Yellow">Yellow (At Risk)</option>
          <option value="Red">Red (Delayed)</option>
        </select>
        <button
          onClick={loadProjects}
          className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200 cursor-pointer"
        >
          Apply
        </button>
      </div>

      {/* Portfolio Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Code / Name</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Site</th>
                <th className="px-4 py-3">Stage-Gate</th>
                <th className="px-4 py-3">Health</th>
                <th className="px-4 py-3">Actual / Plan</th>
                <th className="px-4 py-3">Target Date</th>
                <th className="px-4 py-3">Data</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projects.map((p) => (
                <tr
                  key={p.id}
                  onClick={() => setSelectedId(p.id)}
                  className="cursor-pointer hover:bg-blue-50/40 transition"
                >
                  <td className="px-4 py-3">
                    <div className="font-semibold text-blue-700">{p.code}</div>
                    <div className="text-slate-600">{p.name}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{p.customer_name}</td>
                  <td className="px-4 py-3 font-medium text-slate-700">{p.site_code}</td>
                  <td className="px-4 py-3 text-slate-700">{p.stage_gate}</td>
                  <td className="px-4 py-3"><Badge label={p.health} dot /></td>
                  <td className="px-4 py-3 font-medium text-slate-800">{p.actual_progress}% / {p.planned_progress}%</td>
                  <td className="px-4 py-3 text-slate-600">{p.target_date}</td>
                  <td className="px-4 py-3"><DataSourceTag isDemo={p.is_demo} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create New NPI / Manufacturing Project">
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Project Code</label>
              <input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="NPI-XYZ-100" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Health</label>
              <select value={form.health} onChange={(e) => setForm({ ...form, health: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                <option value="Green">Green</option>
                <option value="Yellow">Yellow</option>
                <option value="Red">Red</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Project Name</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Next-Gen Controller Assembly" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Program</label>
              <select required value={form.program_id} onChange={(e) => setForm({ ...form, program_id: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2 py-2">
                <option value="">Select...</option>
                {lookups.programs.map((pr) => <option key={pr.id} value={pr.id}>{pr.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Customer</label>
              <select required value={form.customer_id} onChange={(e) => setForm({ ...form, customer_id: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2 py-2">
                <option value="">Select...</option>
                {lookups.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Site</label>
              <select required value={form.site_id} onChange={(e) => setForm({ ...form, site_id: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2 py-2">
                <option value="">Select...</option>
                {lookups.sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Critical Path</label>
            <input value={form.critical_path} onChange={(e) => setForm({ ...form, critical_path: e.target.value })} placeholder="EVT -> DVT -> FAI" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 font-medium text-slate-600">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#0F2942] px-4 py-2 font-semibold text-white">Create Project</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
