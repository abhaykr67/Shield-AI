import { describe, expect, it, vi } from 'vitest';

vi.mock('../../src/background/scan-orchestrator', () => ({ scanUrl: vi.fn() }));
vi.mock('../../src/background/db', () => ({
  getThreatLog: async () => [
    {
      timestamp: '2026-12-29T18:00:00.000Z',
      threatScore: 90,
      url: 'http://a.xyz/<script>x</script>',
      reasons: [{ label: '<b>bad</b>' }],
      categories: ['<i>cat</i>'],
    },
  ],
}));

import { blockPattern } from '../../src/background/mv3-blocker';
import { generateThreatReport } from '../../src/background/report-generator';

const blocks = (scanned: string, visited: string, linkOnly = false) =>
  new RegExp(blockPattern(scanned, linkOnly)!).test(visited);

describe('blockPattern', () => {
  it('blocks the whole host and its subdomains, but not lookalike hosts', () => {
    expect(blocks('http://evil.xyz/a', 'https://evil.xyz/other?q=1')).toBe(true);
    expect(blocks('http://evil.xyz/a', 'https://www.evil.xyz/')).toBe(true);
    expect(blocks('http://evil.xyz/a', 'https://notevil.xyz/')).toBe(false);
    expect(blocks('http://evil.xyz/a', 'https://good.com/?next=http://evil.xyz/')).toBe(false);
  });
  it('blocks only the exact link on shared hosts', () => {
    expect(blocks('https://t.me/scam', 'https://t.me/scam', true)).toBe(true);
    expect(blocks('https://t.me/scam', 'https://t.me/friend', true)).toBe(false);
  });
  it('never blocks major sites or non-web addresses', () => {
    expect(blockPattern('https://mail.google.com/x', false)).toBeNull();
    expect(blockPattern('chrome://settings', false)).toBeNull();
    expect(blockPattern('not a url', false)).toBeNull();
  });
});

describe('generateThreatReport', () => {
  it('escapes page-controlled text', async () => {
    const { html } = await generateThreatReport({ from: '', to: '' });
    expect(html).not.toMatch(/<script>x|<b>bad|<i>cat/);
  });
  it('includes threats from the last day of the range', async () => {
    const { html } = await generateThreatReport({ from: '2026-12-01', to: '2026-12-29' });
    expect(html).toContain('Total: <strong>1</strong>');
  });
});
