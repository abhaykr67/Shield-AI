import type { ThreatReason } from '../../shared/types';
import { levelFor, VERDICT } from '../../shared/verdict';

const TONE = {
  safe: 'border-safe/40 bg-safe/10 text-safe',
  caution: 'border-caution/40 bg-caution/10 text-caution',
  danger: 'border-danger/40 bg-danger/10 text-danger',
};

export function Shield({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`flex-none fill-current ${className}`}>
      <path d="M12 1.8 3.5 5v6.2c0 5.1 3.5 9.5 8.5 11 5-1.5 8.5-5.9 8.5-11V5L12 1.8Z" />
    </svg>
  );
}

/** The result of a check: what it is, why, and what to do. `score` is null while checking. */
export function Verdict({ score, subject, reasons, advice }: {
  score: number | null;
  subject?: string;
  reasons: ThreatReason[];
  advice?: string | null;
}) {
  const level = levelFor(score ?? 0);
  return (
    <section aria-live="polite" className={`rounded-xl border p-4 ${score === null ? 'border-line bg-card text-muted' : TONE[level]}`}>
      <div className="flex items-center gap-3">
        <Shield className="h-9 w-9" />
        <div className="min-w-0 flex-1">
          <p className="text-xl font-semibold leading-tight">{score === null ? 'Checking…' : VERDICT[level]}</p>
          {subject && <p className="truncate text-[13px] text-ink">{subject}</p>}
        </div>
        {score !== null && level !== 'safe' && <p className="whitespace-nowrap text-xs text-muted">Risk {score}/100</p>}
      </div>
      {score !== null && level !== 'safe' && (
        <ul className="mt-3 space-y-2 text-[13px] text-ink">
          {reasons.slice(0, 5).map((r) => (
            <li key={r.code}>
              <strong className="font-semibold">{r.label}</strong>
              {r.quote && <q className="block break-words italic">{r.quote}</q>} <span className="text-muted">{r.description}</span>
            </li>
          ))}
        </ul>
      )}
      {advice && <p className="mt-3 text-[13px] font-semibold text-ink">{advice}</p>}
    </section>
  );
}
