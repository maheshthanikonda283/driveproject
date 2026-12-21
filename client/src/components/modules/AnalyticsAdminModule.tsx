import React, { useEffect, useState } from 'react';
import { BarChart3, Download, PlugZap, RefreshCw, Settings, Sparkles } from 'lucide-react';
import { apiFetch, exportToCsv } from '../../services/api';
import { Badge } from '../ui/Badge';

export const AnalyticsModule: React.FC = () => {
  const [data, setData] = useState<{
    insights: Array<{ id: string; category: string; severity: string; title: string; detail: string; recommendation: string }>;
    forecasts: Array<{ customer_name: string; project_code: string; period: string; forecast_qty: number; accuracy_pct: number }>;
    lines: Array<{ code: string; site_code: string; oee_pct: number; yield_pct: number }>;
  } | null>(null);

  useEffect(() => {
    apiFetch<typeof data>('/api/analytics').then(setData);
  }, []);

  if (!data) return <div className="p-6 text-xs text-slate-500">Loading predictive analytics & reporting...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-blue-600" />
            Analytics, Predictive Insights & Reporting
          </h2>
          <p className="text-xs text-slate-500">AI-driven delivery risk flags, quality risk indicators, capacity constraints & CSV/Excel exports.</p>
        </div>
        <button
          onClick={() => exportToCsv('factoryiq_oee_report.csv', data.lines as unknown as Record<string, unknown>[])}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#173a5e] cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" /> Export Executive Report (CSV)
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {data.insights.map((ins) => (
          <div key={ins.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-700">
                <Sparkles className="h-3.5 w-3.5" /> {ins.category}
              </span>
              <Badge label={ins.severity} />
            </div>
            <h4 className="mt-2 text-sm font-semibold text-slate-900">{ins.title}</h4>
            <p className="mt-1 text-xs text-slate-600">{ins.detail}</p>
            <div className="mt-3 rounded-lg bg-blue-50/70 p-2.5 text-[11px] text-blue-900 border border-blue-100">
              <strong>Recommended Action:</strong> {ins.recommendation}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminModule: React.FC = () => {
  const [data, setData] = useState<{
    connectors: Array<{ id: string; system_type: string; name: string; endpoint_url: string; auth_mode: string; status: string; last_sync_at: string; records_synced: number }>;
    syncLogs: Array<{ id: string; system_type: string; connector_name: string; status: string; records_processed: number; message: string; created_at: string }>;
    users: Array<{ id: string; name: string; email: string; department: string; role_name: string; role_category: string }>;
    activity: Array<{ id: string; actor_name: string; action: string; details: string; is_live: number; created_at: string }>;
  } | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  const load = () => {
    apiFetch<typeof data>('/api/admin').then(setData);
  };

  useEffect(() => {
    load();
  }, []);

  const triggerSync = async (id: string) => {
    setSyncingId(id);
    await apiFetch(`/api/admin/connectors/${id}/sync`, { method: 'POST' });
    setSyncingId(null);
    load();
  };

  if (!data) return <div className="p-6 text-xs text-slate-500">Loading Enterprise Administration & Connectors...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Settings className="h-5 w-5 text-blue-600" />
          Administration, ERP/MES/PLM Connectors & Audit Trail
        </h2>
        <p className="text-xs text-slate-500">Manage external system connectors, synchronization logs, RBAC users & immutable audit history.</p>
      </div>

      {/* Integration Connectors */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {data.connectors.map((c) => (
          <div key={c.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <PlugZap className="h-4 w-4 text-blue-600" /> {c.system_type}
              </span>
              <Badge label={c.status} dot />
            </div>
            <div className="mt-1 text-sm font-semibold text-slate-800">{c.name}</div>
            <div className="mt-1 truncate font-mono text-[11px] text-slate-500">{c.endpoint_url}</div>
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
              <span className="text-slate-500">{c.records_synced.toLocaleString()} records</span>
              <button
                onClick={() => triggerSync(c.id)}
                disabled={syncingId === c.id}
                className="inline-flex items-center gap-1 rounded bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                <RefreshCw className={`h-3 w-3 ${syncingId === c.id ? 'animate-spin' : ''}`} /> Sync Now
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Users & Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3 text-sm font-semibold text-slate-900">RBAC Directory ({data.users.length} Roles)</div>
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
            {data.users.map((u) => (
              <div key={u.id} className="flex items-center justify-between px-4 py-2.5">
                <div>
                  <div className="font-semibold text-slate-900">{u.name}</div>
                  <div className="text-slate-500">{u.email}</div>
                </div>
                <Badge label={u.role_name} tone={u.role_category === 'external' ? 'amber' : 'blue'} />
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3 text-sm font-semibold text-slate-900">Synchronization & Audit Logs</div>
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
            {data.syncLogs.map((sl) => (
              <div key={sl.id} className="px-4 py-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">{sl.system_type} • {sl.records_processed} records</span>
                  <Badge label={sl.status} />
                </div>
                <p className="mt-0.5 text-slate-600">{sl.message}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
