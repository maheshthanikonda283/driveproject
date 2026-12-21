import React, { useEffect, useState } from 'react';
import { Activity, Factory, Gauge, Radio } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiFetch } from '../../services/api';
import { Badge, DataSourceTag } from '../ui/Badge';
import { Modal } from '../ui/Modal';

interface ProductionData {
  sites: Array<{ id: string; code: string; name: string; region: string; capacity_utilization: number; status: string }>;
  lines: Array<{
    id: string; site_id: string; site_code: string; code: string; name: string; project_code: string | null;
    shift: string; status: string; planned_output: number; actual_output: number; wip_count: number;
    yield_pct: number; rework_pct: number; downtime_mins: number; oee_pct: number; bottleneck_station: string; is_demo: number;
  }>;
  stations: Array<{
    id: string; line_code: string; code: string; name: string; station_type: string; status: string;
    cycle_time_sec: number; aoi_pass_pct: number | null; xray_pass_pct: number | null; visual_pass_pct: number | null;
    defect_count: number; top_defect_mode: string;
  }>;
  workOrders: Array<{
    id: string; wo_number: string; project_code: string; line_code: string; part_number: string;
    planned_qty: number; completed_qty: number; scrap_qty: number; status: string; due_date: string; is_demo: number;
  }>;
}

export const ProductionModule: React.FC<{ refreshKey: number; onMesUpdated: () => void }> = ({ refreshKey, onMesUpdated }) => {
  const [data, setData] = useState<ProductionData | null>(null);
  const [siteId, setSiteId] = useState('');
  const [mesModal, setMesModal] = useState(false);
  const [mesForm, setMesForm] = useState({ lineId: 'line-gdl-1', actualOutputDelta: 40, yieldPct: 93.8, downtimeDeltaMins: 15 });

  const load = () => {
    const qs = siteId ? `?siteId=${siteId}` : '';
    apiFetch<ProductionData>(`/api/production${qs}`).then(setData);
  };

  useEffect(() => {
    load();
  }, [siteId, refreshKey]);

  const handleMesSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/production/mes-event', { method: 'POST', body: JSON.stringify(mesForm) });
    setMesModal(false);
    load();
    onMesUpdated();
  };

  if (!data) return <div className="p-6 text-xs text-slate-500">Loading real-time factory floor telemetry...</div>;

  const defectPareto = data.stations
    .map((s) => ({ mode: s.top_defect_mode || s.code, defects: s.defect_count }))
    .sort((a, b) => b.defects - a.defects);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Factory className="h-5 w-5 text-blue-600" />
            Real-Time Production Visibility (MES)
          </h2>
          <p className="text-xs text-slate-500">Multi-site line OEE, WIP, shift performance, AOI/X-Ray inline quality & bottleneck tracking.</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={siteId}
            onChange={(e) => setSiteId(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="">All Global Sites</option>
            {data.sites.map((s) => (
              <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
            ))}
          </select>
          <button
            onClick={() => setMesModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
          >
            <Radio className="h-3.5 w-3.5" /> Report Live MES Event
          </button>
        </div>
      </div>

      {/* Site Capacity Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {data.sites.map((s) => (
          <div key={s.id} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">{s.code}</span>
              <Badge label={s.status} />
            </div>
            <div className="mt-1 text-xs text-slate-600 truncate">{s.name}</div>
            <div className="mt-2.5 flex items-center justify-between text-xs">
              <span className="text-slate-500">Capacity Util.</span>
              <span className="font-semibold text-slate-900">{s.capacity_utilization}%</span>
            </div>
          </div>
        ))}
      </div>

      {/* Production Lines */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Gauge className="h-4 w-4 text-blue-600" /> Production Line Performance
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Line / Site</th>
                <th className="px-4 py-2.5">Project</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Output (Act/Plan)</th>
                <th className="px-4 py-2.5">WIP</th>
                <th className="px-4 py-2.5">Yield / Rework</th>
                <th className="px-4 py-2.5">OEE</th>
                <th className="px-4 py-2.5">Bottleneck</th>
                <th className="px-4 py-2.5">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.lines.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{l.code}</div>
                    <div className="text-slate-500">{l.site_code} • {l.shift}</div>
                  </td>
                  <td className="px-4 py-3 font-medium text-blue-700">{l.project_code || '—'}</td>
                  <td className="px-4 py-3"><Badge label={l.status} dot /></td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{l.actual_output} / {l.planned_output}</td>
                  <td className="px-4 py-3">{l.wip_count}</td>
                  <td className="px-4 py-3">
                    <span className={l.yield_pct < 95 ? 'font-bold text-rose-600' : 'font-semibold text-emerald-700'}>
                      {l.yield_pct}%
                    </span>{' '}
                    <span className="text-slate-400">/ {l.rework_pct}%</span>
                  </td>
                  <td className="px-4 py-3 font-bold text-slate-900">{l.oee_pct}%</td>
                  <td className="px-4 py-3 text-slate-600">{l.bottleneck_station}</td>
                  <td className="px-4 py-3"><DataSourceTag isDemo={l.is_demo} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inline Quality & Defect Pareto */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Activity className="h-4 w-4 text-rose-600" /> Inline Defect Mode Pareto (AOI / X-Ray / Visual)
          </h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={defectPareto}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="mode" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="defects" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3">
            <h3 className="text-sm font-semibold text-slate-900">Station-Level Inline Inspection</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {data.stations.map((st) => (
              <div key={st.id} className="flex items-center justify-between px-4 py-3 text-xs">
                <div>
                  <div className="font-semibold text-slate-900">{st.code} — {st.name}</div>
                  <div className="text-slate-500">
                    {st.line_code} • Cycle: {st.cycle_time_sec}s • Top Defect: {st.top_defect_mode} ({st.defect_count})
                  </div>
                </div>
                <div className="text-right space-y-1">
                  <Badge label={st.status} dot />
                  <div className="text-[11px] text-slate-600">
                    {st.aoi_pass_pct ? `AOI ${st.aoi_pass_pct}%` : st.xray_pass_pct ? `X-Ray ${st.xray_pass_pct}%` : `Visual ${st.visual_pass_pct}%`}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Modal open={mesModal} onClose={() => setMesModal(false)} title="Ingest Live MES Production Telemetry">
        <form onSubmit={handleMesSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Production Line</label>
            <select value={mesForm.lineId} onChange={(e) => setMesForm({ ...mesForm, lineId: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2">
              {data.lines.map((l) => (
                <option key={l.id} value={l.id}>{l.code} — {l.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Output Delta (+Units)</label>
              <input type="number" value={mesForm.actualOutputDelta} onChange={(e) => setMesForm({ ...mesForm, actualOutputDelta: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Yield (%)</label>
              <input type="number" step="0.1" value={mesForm.yieldPct} onChange={(e) => setMesForm({ ...mesForm, yieldPct: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Downtime (+Mins)</label>
              <input type="number" value={mesForm.downtimeDeltaMins} onChange={(e) => setMesForm({ ...mesForm, downtimeDeltaMins: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            Submitting triggers the event-driven MES engine: recalculates OEE, updates linked project delivery risk, notifies managers if yield &lt; 95%, and broadcasts live over WebSocket/SSE.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMesModal(false)} className="rounded-lg border border-slate-200 px-4 py-2">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white">Send MES Event</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
