import { useCallback, useEffect, useState } from 'react';
import { adviceFor } from '../../analyzers/tactics';
import { getSettings, saveSettings } from '../../shared/storage';
import { isTrusted, trustDomainOf } from '../../shared/trusted';
import type { LinkScanResult, ThreatLogEntry } from '../../shared/types';
import { hostOf, LogRow } from './ThreatLog';
import { Verdict } from './Verdict';

interface LinkStats {
  total: number;
  suspicious: number;
  danger: number;
}

export function Dashboard({ logs }: { logs: ThreatLogEntry[] }) {
  const [tab, setTab] = useState<{ id: number; url: string } | null>(null);
  const [page, setPage] = useState<LinkScanResult | null>(null);
  const [trusted, setTrusted] = useState(false);
  const [links, setLinks] = useState<LinkStats | null>(null);
  const isWebPage = tab !== null && /^https?:/.test(tab.url);

  const check = useCallback(async (url: string) => {
    setTrusted(isTrusted(url, (await getSettings()).allowlistDomains));
    setPage(await chrome.runtime.sendMessage({ type: 'SCAN_URL', url }));
  }, []);

  useEffect(() => {
    void chrome.tabs.query({ active: true, currentWindow: true }).then(async ([active]) => {
      setTab({ id: active?.id ?? -1, url: active?.url ?? '' });
      if (!active?.id || !/^https?:/.test(active.url ?? '')) return;
      void check(active.url!);
      // Pages opened before ShieldAI was installed have no scanner in them
      setLinks(await chrome.tabs.sendMessage(active.id, { type: 'GET_LINK_STATS' }).catch(() => null));
    });
    const listener = (msg: { type?: string; stats?: LinkStats }) => {
      if (msg.type === 'LINK_STATS_UPDATE' && msg.stats) setLinks(msg.stats);
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, [check]);

  // Only offered here, not on the page: a website could trick the user into clicking it there.
  async function toggleTrust() {
    const url = tab!.url;
    const { allowlistDomains } = await getSettings();
    await saveSettings({
      allowlistDomains: trusted ? allowlistDomains.filter((d) => !isTrusted(url, [d])) : [...allowlistDomains, trustDomainOf(url)],
    });
    await check(url);
  }

  if (tab && !isWebPage) {
    return <p className="rounded-xl border border-line bg-card p-4 text-[13px] text-muted">Open a website to check it. Browser pages like this one are not checked.</p>;
  }
  return (
    <div className="space-y-4">
      <Verdict
        score={page ? page.threatScore : null}
        subject={tab ? hostOf(tab.url) : ''}
        reasons={page?.reasons ?? []}
        advice={page && adviceFor(page.threatScore, page.reasons)}
      />
      <div className="flex items-center justify-between gap-3 text-[13px]">
        <p className="text-muted">
          {trusted
            ? 'You trust this site, so it is not checked.'
            : !links
              ? 'Reload the page to check its links.'
              : `${links.total} links checked: ${links.danger} dangerous, ${links.suspicious} suspicious`}
        </p>
        {tab && (
          <button type="button" className="btn whitespace-nowrap" onClick={() => void toggleTrust()}>
            {trusted ? 'Stop trusting this site' : 'Trust this site'}
          </button>
        )}
      </div>
      <section>
        <h2 className="mb-2 text-[13px] font-semibold">Recent warnings</h2>
        {logs.length === 0 ? (
          <p className="text-[13px] text-muted">None yet. Dangerous links you come across will be listed here.</p>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line bg-card">
            {logs.slice(0, 4).map((e) => <LogRow key={e.id} entry={e} />)}
          </ul>
        )}
      </section>
    </div>
  );
}
