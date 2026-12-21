import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  Box,
  Cpu,
  Factory,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Pause,
  Play,
  Radio,
  Settings,
  ShieldAlert,
  ShoppingCart,
  Truck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { apiFetch, clearToken, getToken, setToken } from './services/api';
import { AuthUser, DashboardSummary, LiveEvent, NavModuleId, Persona } from './types';
import { AuthGate } from './components/AuthGate';
import { OverviewModule } from './components/modules/OverviewModule';
import { ProgramsModule } from './components/modules/ProgramsModule';
import { EngineeringModule } from './components/modules/EngineeringModule';
import { ProductionModule } from './components/modules/ProductionModule';
import { QualityModule } from './components/modules/QualityModule';
import { SupplyChainInventoryLogistics } from './components/modules/SupplyChainInventoryLogistics';
import { ServiceModule } from './components/modules/ServiceModule';
import { CollaborationModule } from './components/modules/CollaborationModule';
import { AdminModule, AnalyticsModule } from './components/modules/AnalyticsAdminModule';
import { Badge } from './components/ui/Badge';

const NAV_ITEMS: Array<{ id: NavModuleId; label: string; perm: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', perm: 'overview', icon: LayoutDashboard },
  { id: 'programs', label: 'Programs & Projects', perm: 'programs:read', icon: FolderKanban },
  { id: 'engineering', label: 'Engineering & NPI', perm: 'engineering:read', icon: Cpu },
  { id: 'production', label: 'Production', perm: 'production:read', icon: Factory },
  { id: 'quality', label: 'Quality & Compliance', perm: 'quality:read', icon: ShieldAlert },
  { id: 'supply_chain', label: 'Supply Chain', perm: 'supply_chain:read', icon: ShoppingCart },
  { id: 'inventory', label: 'Inventory', perm: 'inventory:read', icon: Box },
  { id: 'logistics', label: 'Logistics', perm: 'logistics:read', icon: Truck },
  { id: 'service', label: 'After-Sales Service', perm: 'service:read', icon: Wrench },
  { id: 'collaboration', label: 'Documents & Collab', perm: 'collaboration', icon: MessageSquare },
  { id: 'analytics', label: 'Analytics & Reports', perm: 'analytics', icon: BarChart3 },
  { id: 'admin', label: 'Administration', perm: '*', icon: Settings },
];

function userCanAccess(user: AuthUser, perm: string): boolean {
  if (user.permissions.includes('*')) return true;
  if (user.permissions.includes(perm)) return true;
  const [mod] = perm.split(':');
  return user.permissions.includes(mod) || user.permissions.some((p) => p.startsWith(`${mod}:`));
}

export function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeNav, setActiveNav] = useState<NavModuleId>('overview');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [liveEvents, setLiveEvents] = useState<LiveEvent[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [simulating, setSimulating] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [autoStream, setAutoStream] = useState(true);
  const [toastEvent, setToastEvent] = useState<LiveEvent | null>(null);

  const loadSession = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setCheckingAuth(false);
      return;
    }
    try {
      const res = await apiFetch<{ user: AuthUser }>('/api/auth/me');
      setUser(res.user);
      setActiveNav('overview');
    } catch {
      clearToken();
      setUser(null);
    } finally {
      setCheckingAuth(false);
    }
  }, []);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiFetch<DashboardSummary>('/api/dashboard/summary');
      setSummary(data);
    } catch {
      // ignore transient error
    }
  }, [user]);

  useEffect(() => {
    loadSession();
    apiFetch<{ personas: Persona[] }>('/api/auth/personas').then((r) => setPersonas(r.personas)).catch(() => {});
  }, [loadSession]);

  useEffect(() => {
    if (!user) return;
    loadDashboard();
    apiFetch<{ events: LiveEvent[] }>('/api/dashboard/recent')
      .then((r) => setLiveEvents(r.events))
      .catch(() => {});

    const token = getToken();
    const es = new EventSource(`/api/dashboard/stream?token=${encodeURIComponent(token || '')}`);
    es.onmessage = (msg) => {
      try {
        const parsed = JSON.parse(msg.data);
        if (parsed && parsed.id && parsed.type !== 'CONNECTED') {
          const ev = parsed as LiveEvent;
          setLiveEvents((prev) => [ev, ...prev.slice(0, 29)]);
          if (ev.severity === 'critical' || ev.severity === 'warning') {
            setToastEvent(ev);
          }
          setRefreshKey((k) => k + 1);
          loadDashboard();
        }
      } catch {
        // ignore heartbeat
      }
    };
    return () => es.close();
  }, [user, loadDashboard]);

  // Autonomous real-time telemetry ticker (works on both local server & Vercel serverless)
  useEffect(() => {
    if (!user || !autoStream) return;
    const timer = setInterval(async () => {
      try {
        const res = await apiFetch<{ ok: boolean; event: LiveEvent }>('/api/dashboard/realtime-tick', {
          method: 'POST',
        });
        if (res?.event) {
          setLiveEvents((prev) => {
            if (prev.some((p) => p.id === res.event.id)) return prev;
            return [res.event, ...prev.slice(0, 29)];
          });
          if (res.event.severity === 'critical' || res.event.severity === 'warning') {
            setToastEvent(res.event);
          }
          setRefreshKey((k) => k + 1);
          loadDashboard();
        }
      } catch {
        // ignore transient tick error
      }
    }, 12000);
    return () => clearInterval(timer);
  }, [user, autoStream, loadDashboard]);

  useEffect(() => {
    if (!toastEvent) return;
    const t = setTimeout(() => setToastEvent(null), 5000);
    return () => clearTimeout(t);
  }, [toastEvent]);

  const handleSimulateMes = async () => {
    setSimulating(true);
    try {
      await apiFetch('/api/production/mes-event', {
        method: 'POST',
        body: JSON.stringify({
          lineId: 'line-gdl-1',
          actualOutputDelta: 35,
          yieldPct: 94.4,
          downtimeDeltaMins: 15,
        }),
      });
      await loadDashboard();
      setRefreshKey((k) => k + 1);
    } finally {
      setSimulating(false);
    }
  };

  const handleSwitchRole = async (userId: string) => {
    const res = await apiFetch<{ token: string }>('/api/auth/switch-role', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
    setToken(res.token);
    setRoleOpen(false);
    await loadSession();
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    clearToken();
    setUser(null);
  };

  const markAllRead = async () => {
    await apiFetch('/api/dashboard/notifications/read-all', { method: 'POST' });
    loadDashboard();
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Initializing Nexgile FactoryIQ Portal...
      </div>
    );
  }

  if (!user) {
    return <AuthGate onAuthenticated={loadSession} />;
  }

  const allowedNav = NAV_ITEMS.filter((item) => userCanAccess(user, item.perm));
  const currentNavLabel = NAV_ITEMS.find((n) => n.id === activeNav)?.label || 'Overview';

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 transform bg-[#0F2942] text-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 font-bold text-white shadow-sm">
              FIQ
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight">NEXGILE</div>
              <div className="text-[10px] font-medium uppercase tracking-widest text-blue-300">FactoryIQ Portal</div>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-300 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="p-3 space-y-1 overflow-y-auto h-[calc(100vh-8.5rem)]">
          {allowedNav.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveNav(item.id);
                  setSidebarOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium transition cursor-pointer ${
                  active ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3 text-[11px] text-slate-400">
          <div className="flex items-center justify-between">
            <span>Demo & Live Hybrid</span>
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" /> SSE
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden">
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-xs text-slate-500">
              <span className="font-medium text-slate-400">FactoryIQ</span>
              <span className="mx-1.5">/</span>
              <span className="font-semibold text-slate-900">{currentNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Live Auto-Stream Toggle */}
            <button
              onClick={() => setAutoStream((v) => !v)}
              title="Toggle autonomous real-time telemetry stream (12s)"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                autoStream
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {autoStream ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <Pause className="h-3 w-3" />
                  <span className="hidden md:inline">Live Stream</span>
                </>
              ) : (
                <>
                  <Play className="h-3 w-3" />
                  <span className="hidden md:inline">Stream Paused</span>
                </>
              )}
            </button>

            {/* Role Switcher */}
            <div className="relative">
              <button
                onClick={() => {
                  setRoleOpen(!roleOpen);
                  setNotifOpen(false);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Users className="h-3.5 w-3.5 text-blue-600" />
                <span className="hidden sm:inline">{user.roleName}</span>
              </button>
              {roleOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-2 shadow-xl z-50 max-h-96 overflow-y-auto">
                  <div className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Switch Active Role (13 RBAC Dashboards)
                  </div>
                  {personas.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => handleSwitchRole(p.id)}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-50 cursor-pointer ${
                        p.id === user.id ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate">{p.role_name}</div>
                        <div className="truncate text-[10px] text-slate-400">{p.name}</div>
                      </div>
                      <Badge label={p.role_category} tone={p.role_category === 'external' ? 'amber' : 'blue'} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Notification Center */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  setRoleOpen(false);
                }}
                className="relative rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {(summary?.unreadCount ?? 0) > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white">
                    {summary?.unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white shadow-xl z-50">
                  <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5">
                    <span className="text-xs font-semibold text-slate-900">Notifications</span>
                    <button onClick={markAllRead} className="text-[11px] font-medium text-blue-600 hover:underline cursor-pointer">
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {(summary?.notifications || []).map((n) => (
                      <div key={n.id} className={`p-3 text-xs ${n.is_read ? 'opacity-65' : 'bg-blue-50/30'}`}>
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-900">{n.title}</span>
                          <Badge label={n.severity} />
                        </div>
                        <p className="mt-1 text-slate-600">{n.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* User Avatar & Logout */}
            <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0F2942] text-xs font-bold text-white">
                {user.avatarInitials}
              </div>
              <div className="hidden md:block text-xs leading-tight">
                <div className="font-semibold text-slate-900">{user.name}</div>
                <div className="text-[10px] text-slate-500">{user.department}</div>
              </div>
              <button
                onClick={handleLogout}
                title="Sign out"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Live Telemetry Ticker Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-900 px-4 py-1.5 text-xs text-slate-200 sm:px-6">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex shrink-0 items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300 border border-emerald-400/30">
              <Radio className="h-3 w-3 animate-pulse" /> LIVE FEED
            </span>
            <span className="truncate text-[11px]">
              {liveEvents[0]
                ? `${liveEvents[0].title} — ${liveEvents[0].message}`
                : 'Connected to FactoryIQ Real-Time Event Bus • Monitoring MES, SPC, WMS & Logistics...'}
            </span>
          </div>
          <span className="hidden sm:inline shrink-0 text-[10px] text-slate-400">
            {liveEvents[0] ? new Date(liveEvents[0].timestamp).toLocaleTimeString() : ''}
          </span>
        </div>

        {/* Active Module Workspace */}
        <main className="flex-1 p-4 sm:p-6">
          {activeNav === 'overview' && (
            <OverviewModule
              user={user}
              summary={summary}
              liveEvents={liveEvents}
              onNavigate={setActiveNav}
              onSimulateMes={handleSimulateMes}
              simulating={simulating}
            />
          )}
          {activeNav === 'programs' && <ProgramsModule />}
          {activeNav === 'engineering' && <EngineeringModule />}
          {activeNav === 'production' && (
            <ProductionModule refreshKey={refreshKey} onMesUpdated={loadDashboard} />
          )}
          {activeNav === 'quality' && <QualityModule refreshKey={refreshKey} />}
          {activeNav === 'supply_chain' && <SupplyChainInventoryLogistics mode="supply_chain" />}
          {activeNav === 'inventory' && <SupplyChainInventoryLogistics mode="inventory" />}
          {activeNav === 'logistics' && <SupplyChainInventoryLogistics mode="logistics" />}
          {activeNav === 'service' && <ServiceModule />}
          {activeNav === 'collaboration' && <CollaborationModule />}
          {activeNav === 'analytics' && <AnalyticsModule />}
          {activeNav === 'admin' && <AdminModule />}
        </main>
      </div>

      {/* Real-Time Toast Alert */}
      {toastEvent && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-rose-200 bg-white p-4 shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Badge label={toastEvent.severity} dot />
                <span className="text-xs font-bold text-slate-900">{toastEvent.title}</span>
              </div>
              <p className="mt-1 text-xs text-slate-600">{toastEvent.message}</p>
            </div>
            <button onClick={() => setToastEvent(null)} className="text-slate-400 hover:text-slate-600">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
