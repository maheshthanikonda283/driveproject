import React, { useEffect, useState } from 'react';
import { BookOpen, FileText, MessageSquare, Paperclip, Send } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { Badge, DataSourceTag } from '../ui/Badge';

interface CollabData {
  documents: Array<{ id: string; doc_code: string; title: string; category: string; project_code: string | null; revision: string; approval_status: string; author_name: string; file_type: string; updated_at: string; is_demo: number }>;
  threads: Array<{ id: string; title: string; project_code: string | null; category: string; created_by: string; updated_at: string }>;
  messages: Array<{ id: string; thread_id: string; author_name: string; author_role: string; body: string; attachment_name: string | null; created_at: string }>;
}

export const CollaborationModule: React.FC = () => {
  const [data, setData] = useState<CollabData | null>(null);
  const [selectedThreadId, setSelectedThreadId] = useState<string>('thr-1');
  const [reply, setReply] = useState('');

  const load = () => {
    apiFetch<CollabData>('/api/collaboration').then((res) => {
      setData(res);
      if (res.threads.length && !res.threads.find((t) => t.id === selectedThreadId)) {
        setSelectedThreadId(res.threads[0].id);
      }
    });
  };

  useEffect(() => {
    load();
  }, []);

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reply.trim()) return;
    await apiFetch(`/api/threads/${selectedThreadId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body: reply }),
    });
    setReply('');
    load();
  };

  const approveDoc = async (id: string) => {
    await apiFetch(`/api/documents/${id}/approve`, { method: 'PATCH' });
    load();
  };

  if (!data) return <div className="p-6 text-xs text-slate-500">Loading Documents & Collaboration hub...</div>;

  const activeMessages = data.messages.filter((m) => m.thread_id === selectedThreadId);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-blue-600" />
          Documents, CAD/Gerber & Collaboration Hub
        </h2>
        <p className="text-xs text-slate-500">Controlled engineering documents, approval baselines, project communication threads & knowledge base.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Threads List + Chat */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden flex flex-col">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap gap-2">
            {data.threads.map((t) => (
              <button
                key={t.id}
                onClick={() => setSelectedThreadId(t.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  selectedThreadId === t.id ? 'bg-[#0F2942] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {t.project_code ? `[${t.project_code}] ` : ''}{t.title}
              </button>
            ))}
          </div>

          <div className="flex-1 p-4 space-y-3 max-h-80 overflow-y-auto">
            {activeMessages.map((m) => (
              <div key={m.id} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{m.author_name} <span className="font-normal text-blue-700">({m.author_role})</span></span>
                  <span className="text-[10px] text-slate-400">{new Date(m.created_at).toLocaleString()}</span>
                </div>
                <p className="mt-1.5 text-slate-700">{m.body}</p>
                {m.attachment_name && (
                  <div className="mt-2 inline-flex items-center gap-1 rounded bg-white border border-slate-200 px-2 py-0.5 text-[11px] text-blue-700">
                    <Paperclip className="h-3 w-3" /> {m.attachment_name}
                  </div>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={sendReply} className="border-t border-slate-200 p-3 flex gap-2">
            <input
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder="Post an engineering or program update..."
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
            />
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] px-4 py-2 text-xs font-semibold text-white hover:bg-[#173a5e] cursor-pointer">
              <Send className="h-3.5 w-3.5" /> Send
            </button>
          </form>
        </div>

        {/* Engineering Knowledge Base */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-blue-600" /> Knowledge Base & Standards
          </h3>
          <div className="space-y-2 text-xs">
            {[
              { title: 'IPC-A-610 Class 3 Workmanship Guide', tag: 'Manufacturing' },
              { title: 'Vacuum Reflow Profile Setup (SiC)', tag: 'Process SOP' },
              { title: 'AS9102 First Article Inspection (FAI)', tag: 'Quality' },
              { title: '3D CAD / Gerber Viewer Guidelines', tag: 'Engineering' },
            ].map((kb) => (
              <div key={kb.title} className="rounded-lg border border-slate-100 bg-slate-50 p-2.5 flex items-center justify-between">
                <span className="font-medium text-slate-800">{kb.title}</span>
                <Badge label={kb.tag} tone="blue" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Document Control Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3 flex items-center gap-2">
          <FileText className="h-4 w-4 text-blue-600" />
          <h3 className="text-sm font-semibold text-slate-900">Controlled Artifacts (3D CAD, Gerber, Schematics & SOPs)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Doc Code</th>
                <th className="px-4 py-2.5">Title</th>
                <th className="px-4 py-2.5">Format</th>
                <th className="px-4 py-2.5">Revision</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Source</th>
                <th className="px-4 py-2.5 text-right">Workflow</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.documents.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900">{d.doc_code}</td>
                  <td className="px-4 py-3">{d.title}</td>
                  <td className="px-4 py-3 text-slate-600">{d.file_type}</td>
                  <td className="px-4 py-3 font-semibold">{d.revision}</td>
                  <td className="px-4 py-3"><Badge label={d.approval_status} dot /></td>
                  <td className="px-4 py-3"><DataSourceTag isDemo={d.is_demo} /></td>
                  <td className="px-4 py-3 text-right">
                    {d.approval_status === 'In Review' && (
                      <button
                        onClick={() => approveDoc(d.id)}
                        className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                      >
                        Approve Baseline
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
