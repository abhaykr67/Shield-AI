import { useState } from 'react';
import { adviceFor } from '../../analyzers/tactics';
import type { EmailScanResult, LinkScanResult, ThreatReason } from '../../shared/types';
import { Verdict } from './Verdict';

const ONLY_A_LINK = /^(https?:\/\/)?[^\s/]+\.[^\s]+$/i;

export function QuickScan() {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ score: number; subject: string; reasons: ThreatReason[]; advice: string | null } | null>(null);

  async function run() {
    const text = input.trim();
    setLoading(true);
    setResult(null);
    try {
      if (ONLY_A_LINK.test(text)) {
        const url = /^https?:/i.test(text) ? text : `https://${text}`;
        const r: LinkScanResult = await chrome.runtime.sendMessage({ type: 'SCAN_URL', url });
        setResult({ score: r.threatScore, subject: url, reasons: r.reasons, advice: adviceFor(r.threatScore, r.reasons) });
      } else {
        const r: EmailScanResult = await chrome.runtime.sendMessage({ type: 'SCAN_EMAIL', body: text });
        setResult({ score: r.threatScore, subject: 'Your message', reasons: r.reasons, advice: r.advice });
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <label className="block space-y-1.5 text-[13px]">
        <span className="font-semibold">Paste a link or a message</span>
        <textarea
          className="field min-h-[130px]"
          placeholder="An SMS, WhatsApp message, email or web address, in English, Hindi or Hinglish"
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
      </label>
      <button type="button" disabled={loading || !input.trim()} className="btn-main w-full" onClick={() => void run()}>
        {loading ? 'Checking…' : 'Check'}
      </button>
      {result && <Verdict {...result} />}
    </div>
  );
}
