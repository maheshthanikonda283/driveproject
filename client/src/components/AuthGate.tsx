import React, { useEffect, useState } from 'react';
import { Factory, Lock, ShieldCheck, Users } from 'lucide-react';
import { apiFetch, setToken } from '../services/api';
import { Persona } from '../types';

interface AuthGateProps {
  onAuthenticated: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({ onAuthenticated }) => {
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [email, setEmail] = useState('admin@nexgile.io');
  const [password, setPassword] = useState('FactoryIQ2026!');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiFetch<{ personas: Persona[] }>('/api/auth/personas')
      .then((res) => setPersonas(res.personas))
      .catch((e) => setError(e.message));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(res.token);
      onAuthenticated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchPersona = async (userId: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ token: string }>('/api/auth/switch-role', {
        method: 'POST',
        body: JSON.stringify({ userId }),
      });
      setToken(res.token);
      onAuthenticated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const internal = personas.filter((p) => p.role_category === 'internal');
  const external = personas.filter((p) => p.role_category === 'external');

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl">
        <div className="mb-8 text-center">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#0F2942] text-white shadow-md">
            <Factory className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
            NEXGILE – FACTORYIQ MANUFACTURING EXCELLENCE PORTAL
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Enterprise Real-Time Platform • R&D → NPI → Production → Quality → Supply Chain → After-Sales
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          {/* Credentials Sign-In */}
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2 text-slate-900 font-semibold mb-4">
              <Lock className="h-4 w-4 text-blue-600" />
              Enterprise Sign-In
            </div>
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Work Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  required
                />
              </div>
              {error && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-700">{error}</div>
              )}
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[#0F2942] py-2.5 text-sm font-semibold text-white hover:bg-[#163a5c] transition cursor-pointer disabled:opacity-60"
              >
                {loading ? 'Signing in...' : 'Sign In to FactoryIQ'}
              </button>
            </form>
            <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-500 border border-slate-200">
              <span className="font-semibold text-slate-700">Demo Credentials:</span> Any persona email with password{' '}
              <code className="rounded bg-slate-200 px-1 py-0.5 text-slate-800">FactoryIQ2026!</code>
            </div>
          </div>

          {/* 13 RBAC Personas Quick Launch */}
          <div className="lg:col-span-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <Users className="h-4 w-4 text-blue-600" />
                Role-Based Access Quick Launch (13 Roles)
              </div>
              <span className="text-[11px] font-medium text-slate-500">Click any role to launch</span>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Internal Enterprise Roles (11)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {internal.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => handleSwitchPersona(p.id)}
                      disabled={loading}
                      className="flex items-center gap-2.5 rounded-lg border border-slate-200 p-2 text-left hover:border-blue-400 hover:bg-blue-50/50 transition cursor-pointer"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#0F2942] text-xs font-bold text-white">
                        {p.avatar_initials}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-slate-900">{p.role_name}</div>
                        <div className="truncate text-[11px] text-slate-500">{p.name}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  External Segregated Portals (2)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {external.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => handleSwitchPersona(p.id)}
                      disabled={loading}
                      className="flex items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50/40 p-2 text-left hover:border-amber-400 hover:bg-amber-50 transition cursor-pointer"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-amber-600 text-xs font-bold text-white">
                        <ShieldCheck className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-slate-900">{p.role_name}</div>
                        <div className="truncate text-[11px] text-slate-600">{p.name}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
