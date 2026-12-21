import React from 'react';

type Tone = 'green' | 'yellow' | 'red' | 'blue' | 'slate' | 'amber';

const TONE_MAP: Record<Tone, string> = {
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  yellow: 'bg-amber-50 text-amber-700 border-amber-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  red: 'bg-rose-50 text-rose-700 border-rose-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
};

export function statusToTone(status: string): Tone {
  const s = status.toLowerCase();
  if (['green', 'approved', 'completed', 'running', 'passed', 'closed', 'active', 'delivered', 'connected', 'covered', 'low', 'baseline', 'in stock'].includes(s)) {
    return 'green';
  }
  if (['yellow', 'at risk', 'in progress', 'review', 'in review', 'changeover', 'warning', 'nrnd', 'expiring soon', 'low stock', 'conditional', 'in transit', 'medium', 'demo connector', 'requested', 'action plan', 'rca'].includes(s)) {
    return 'yellow';
  }
  if (['red', 'delayed', 'critical', 'down', 'eol', 'shortage', 'customs hold', 'exception', 'rejected', 'expired', 'high', 'hold', 'hold - ncr', 'open'].includes(s)) {
    return 'red';
  }
  return 'blue';
}

export const Badge: React.FC<{ label: string; tone?: Tone; dot?: boolean }> = ({ label, tone, dot }) => {
  const resolved = tone || statusToTone(label);
  const dotColor =
    resolved === 'green'
      ? 'bg-emerald-500'
      : resolved === 'yellow' || resolved === 'amber'
      ? 'bg-amber-500'
      : resolved === 'red'
      ? 'bg-rose-500'
      : resolved === 'blue'
      ? 'bg-blue-500'
      : 'bg-slate-500';

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONE_MAP[resolved]}`}>
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />}
      {label}
    </span>
  );
};

export const DataSourceTag: React.FC<{ isDemo?: number | boolean }> = ({ isDemo = 1 }) => {
  if (isDemo === 0 || isDemo === false) {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 border border-emerald-200">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
        LIVE
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 border border-slate-200">
      DEMO
    </span>
  );
};
