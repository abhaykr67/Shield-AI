import { useState } from 'react';
import type { ThreatLogEntry } from '../../shared/types';
import { levelFor, VERDICT } from '../../shared/verdict';

const TEXT = { safe: 'text-muted', caution: 'text-caution', danger: 'text-danger' };

export const hostOf = (url: string) => (URL.canParse(url) ? new URL(url).hostname : url);

export function LogRow({ entry }: { entry: ThreatLogEntry }) {
  const level = levelFor(entry.threatScore);
  return (
    <li className="px-3 py-2 text-[13px]" title={entry.url}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="truncate font-medium">{hostOf(entry.url ?? '')}</span>
        <span className={`whitespace-nowrap font-medium ${TEXT[level]}`}>{level === 'safe' ? 'Low risk' : VERDICT[level]}</span>
      </div>
      <div className="flex items-baseline justify-between gap-3 text-xs text-muted">
        <span className="truncate">{entry.categories[0]}</span>
        <time className="whitespace-nowrap" dateTime={entry.timestamp}>
          {new Date(entry.timestamp).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
        </time>
      </div>
    </li>
  );
}

function download(name: string, type: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

// A cell starting with = + - or @ would run as a formula in Excel, and links are attacker-controlled
const cell = (v: string | number) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;

export function ThreatLog({ entries }: { entries: ThreatLogEntry[] }) {
  const [q, setQ] = useState('');
  const shown = entries.filter((e) => (e.url ?? '').toLowerCase().includes(q.toLowerCase()));

  async function openReport() {
    const day = (d: Date) => d.toISOString().slice(0, 10);
    const from = new Date();
    from.setDate(from.getDate() - 30);
    const res = await chrome.runtime.sendMessage({ type: 'GENERATE_REPORT', dateRange: { from: day(from), to: day(new Date()) } });
    if (res?.html) await chrome.tabs.create({ url: `data:text/html;charset=utf-8,${encodeURIComponent(res.html)}` });
  }

  const csv = () =>
    [['time', 'link', 'risk', 'reasons'], ...shown.map((e) => [e.timestamp, e.url ?? '', e.threatScore, e.categories.join('; ')])]
      .map((row) => row.map(cell).join(','))
      .join('\r\n');

  if (entries.length === 0) return <p className="text-[13px] text-muted">No warnings yet.</p>;
  return (
    <div className="space-y-3">
      <input className="field" aria-label="Search links" placeholder="Search links" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="max-h-[330px] divide-y divide-line overflow-auto rounded-xl border border-line bg-card">
        {shown.map((e) => <LogRow key={e.id} entry={e} />)}
        {shown.length === 0 && <li className="px-3 py-2 text-[13px] text-muted">No link matches your search.</li>}
      </ul>
      <div className="flex gap-2">
        <button type="button" className="btn" onClick={() => void openReport()}>Open report</button>
        <button type="button" className="btn" onClick={() => download('shieldai-warnings.csv', 'text/csv', csv())}>Export CSV</button>
        <button type="button" className="btn" onClick={() => download('shieldai-warnings.json', 'application/json', JSON.stringify(shown, null, 2))}>Export JSON</button>
      </div>
    </div>
  );
}
