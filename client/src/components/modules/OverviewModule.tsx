import React from 'react';
import {
  Activity,
  AlertTriangle,
  Box,
  CheckCircle2,
  ClipboardCheck,
  Factory,
  FolderKanban,
  PackageCheck,
  RefreshCw,
  ShieldAlert,
  ShoppingCart,
  Truck,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AuthUser, DashboardSummary, LiveEvent, NavModuleId } from '../../types';
import { KpiCard } from '../ui/KpiCard';
import { Badge, DataSourceTag } from '../ui/Badge';

interface OverviewModuleProps {
  user: AuthUser;
  summary: DashboardSummary | null;
  liveEvents: LiveEvent[];
  onNavigate: (mod: NavModuleId) => void;
  onSimulateMes: () => void;
  simulating: boolean;
}

export const OverviewModule: React.FC<OverviewModuleProps> = ({
  user,
  summary,
  liveEvents,
  onNavigate,
  onSimulateMes,
  simulating,
}) => {
  if (!summary) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="text-sm text-slate-500">Loading real-time executive telemetry...</div>
      </div>
    );
  }

  const isCustomer = user.roleName === 'Customer';
  const isSupplier = user.roleName === 'Supplier';

  const healthData = [
    { name: 'On Track (Green)', value: summary.projectSummary.green, color: '#10b981' },
    { name: 'At Risk (Yellow)', value: summary.projectSummary.yellow, color: '#f59e0b' },
    { name: 'Delayed (Red)', value: summary.projectSummary.red, color: '#ef4444' },
  ];

  const lineChartData = summary.production.lines.map((l) => ({
    name: l.code,
    Planned: l.planned_output,
    Actual: l.actual_output,
    Yield: l.yield_pct,
  }));

  return (
    <div className="space-y-6">
      {/* Role Context Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-blue-200 bg-gradient-to-r from-[#0F2942] to-[#173e63] p-5 text-white shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-blue-500/20 px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-blue-200 border border-blue-400/30">
              {user.roleCategory} Role • {user.roleName}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-medium text-emerald-300 border border-emerald-400/30">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              Live Event Bus Connected
            </span>
          </div>
          <h2 className="mt-2 text-xl font-bold tracking-tight">
            {isCustomer
              ? 'Customer Program & Delivery Excellence Portal'
              : isSupplier
              ? 'Supplier Collaboration & Fulfillment Portal'
              : 'Nexgile – FactoryIQ Executive Command Center'}
          </h2>
          <p className="mt-0.5 text-sm text-blue-100/80">
            End-to-end visibility across R&D, NPI, Production, Quality, Supply Chain, Logistics & After-Sales Service.
          </p>
        </div>

        {!isCustomer && !isSupplier && (
          <button
            onClick={onSimulateMes}
            disabled={simulating}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 disabled:opacity-60 transition cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${simulating ? 'animate-spin' : ''}`} />
            {simulating ? 'Ingesting MES Event...' : 'Trigger Live MES Event'}
          </button>
        )}
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Active Projects"
          value={summary.projectSummary.total}
          subtitle={`${summary.projectSummary.green} Green • ${summary.projectSummary.yellow} Yellow • ${summary.projectSummary.red} Red`}
          icon={FolderKanban}
          accent="navy"
          onClick={() => onNavigate('programs')}
        />
        {!isSupplier && (
          <KpiCard
            title="Production vs Plan"
            value={`${summary.production.achievementPct}%`}
            subtitle={`${summary.production.totalActual.toLocaleString()} / ${summary.production.totalPlanned.toLocaleString()} units`}
            icon={Factory}
            accent="blue"
            onClick={() => onNavigate('production')}
          />
        )}
        {!isCustomer && !isSupplier && (
          <KpiCard
            title="Overall Production Yield"
            value={`${summary.production.avgYield}%`}
            subtitle={`Rework Rate: ${summary.production.avgRework}%`}
            icon={CheckCircle2}
            accent="green"
            onClick={() => onNavigate('production')}
          />
        )}
        {!isCustomer && (
          <KpiCard
            title="Open NCR / CAPA"
            value={`${summary.quality.openNcrs} / ${summary.quality.openCapas}`}
            subtitle="Active Quality Investigations"
            icon={ShieldAlert}
            accent={summary.quality.openNcrs > 1 ? 'red' : 'amber'}
            onClick={() => onNavigate('quality')}
          />
        )}
        {!isCustomer && (
          <KpiCard
            title="Supplier Delivery OTD"
            value={`${summary.supplyChain.avgSupplierOtd}%`}
            subtitle={`${summary.supplyChain.pendingPos} Pending Purchase Orders`}
            icon={ShoppingCart}
            accent="blue"
            onClick={() => onNavigate('supply_chain')}
          />
        )}
        {!isCustomer && !isSupplier && (
          <KpiCard
            title="Available Inventory"
            value={summary.supplyChain.availableInventoryUnits.toLocaleString()}
            subtitle={`${summary.supplyChain.lowStockItems} items below min threshold`}
            icon={Box}
            accent={summary.supplyChain.lowStockItems > 0 ? 'amber' : 'green'}
            onClick={() => onNavigate('inventory')}
          />
        )}
        <KpiCard
          title="Customer Delivery OTD"
          value={`${summary.logistics.customerOtdPct}%`}
          subtitle={`${summary.logistics.activeShipments} Active Shipments`}
          icon={Truck}
          accent="navy"
          onClick={() => onNavigate('logistics')}
        />
        <KpiCard
          title="After-Sales RMA / Repair"
          value={`${summary.service.openRmas} / ${summary.service.openRepairs}`}
          subtitle={`${summary.service.warrantyClaims} Warranty Claims`}
          icon={Wrench}
          accent="amber"
          onClick={() => onNavigate('service')}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {!isSupplier && (
          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Production Output vs Plan by Line</h3>
                <p className="text-xs text-slate-500">Live MES unit achievement across global manufacturing sites</p>
              </div>
              <button
                onClick={() => onNavigate('production')}
                className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
              >
                Drill-down →
              </button>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={lineChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="Planned" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Actual" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Project Portfolio Health</h3>
              <p className="text-xs text-slate-500">NPI & Production program status</p>
            </div>
            <button
              onClick={() => onNavigate('programs')}
              className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
            >
              View All →
            </button>
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={healthData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={48} outerRadius={72} paddingAngle={3}>
                  {healthData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1.5">
            {healthData.map((h) => (
              <div key={h.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: h.color }} />
                  {h.name}
                </span>
                <span className="font-semibold text-slate-900">{h.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Portfolio Table + Real-Time Event Stream */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-blue-600" />
              <h3 className="text-sm font-semibold text-slate-900">Active Programs & Risk Watch</h3>
            </div>
            <span className="text-xs text-slate-500">{summary.projects.length} authorized</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Project</th>
                  <th className="px-4 py-2.5">Stage-Gate</th>
                  <th className="px-4 py-2.5">Health</th>
                  <th className="px-4 py-2.5">Progress (Act/Plan)</th>
                  <th className="px-4 py-2.5">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.projects.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => onNavigate('programs')}
                    className="cursor-pointer hover:bg-slate-50/80 transition"
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{p.code}</div>
                      <div className="text-xs text-slate-500">{p.name}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{p.stage_gate}</td>
                    <td className="px-4 py-3">
                      <Badge label={p.health} dot />
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              p.health === 'Green' ? 'bg-emerald-500' : p.health === 'Yellow' ? 'bg-amber-500' : 'bg-rose-500'
                            }`}
                            style={{ width: `${p.actual_progress}%` }}
                          />
                        </div>
                        <span className="font-medium text-slate-700">
                          {p.actual_progress}% / {p.planned_progress}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <DataSourceTag isDemo={p.is_demo} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-600" />
              <h3 className="text-sm font-semibold text-slate-900">Real-Time Event Stream</h3>
            </div>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">LIVE</span>
          </div>
          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {liveEvents.length === 0 ? (
              <div className="p-5 text-center text-xs text-slate-500">
                <PackageCheck className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                Waiting for live MES, Quality, or Logistics events. Click &ldquo;Trigger Live MES Event&rdquo; above to test real-time propagation.
              </div>
            ) : (
              liveEvents.map((ev) => (
                <div key={ev.id} className="p-3.5 hover:bg-slate-50">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      {ev.severity === 'critical' && <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />}
                      {ev.title}
                    </span>
                    <DataSourceTag isDemo={!ev.isLive} />
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{ev.message}</p>
                  <p className="mt-1 text-[10px] text-slate-400">{new Date(ev.timestamp).toLocaleTimeString()}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
