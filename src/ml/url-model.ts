// url-model.ts — logistic regression over hashed URL features. Trained by scripts/train-url-model.ts.
// Training and the extension both use urlFeatures(), so they cannot disagree about the input.
import { hash32, siteOf } from '../shared/site';
import { predict, type LinearModel } from './linear-model';

export const MODEL_SIZE = 1 << 16;

const bucket = (n: number, step: number, max: number) => Math.min(max, Math.floor(n / step));

function addGrams(out: Set<string>, tag: string, text: string, sizes: number[]) {
  for (const n of sizes) for (let i = 0; i + n <= text.length; i++) out.add(tag + text.slice(i, i + n));
}

/** Positions of the features present in a URL. The scheme and "www." are ignored on purpose. */
export function urlFeatures(url: string): number[] {
  const u = new URL(url);
  const host = u.hostname.replace(/^www\./, '');
  const site = siteOf(host);
  const sub = site.isIp ? '' : host.slice(0, Math.max(0, host.length - site.domain.length - 1));
  const rest = (u.pathname + u.search).toLowerCase().slice(0, 120).replace(/\d/g, '0');
  const letters = site.label.replace(/[^a-z]/g, '');
  const digits = host.replace(/\D/g, '').length;

  const f = new Set<string>();
  addGrams(f, 'h', `^${site.label.replace(/\d/g, '0')}$`, [3, 4, 5]);
  if (sub) addGrams(f, 's', `^${sub.replace(/\d/g, '0')}$`, [3, 4]);
  addGrams(f, 'p', rest, [4]);
  for (const w of rest.split(/[^a-z0]+/)) if (w.length > 2) f.add('w' + w);
  f.add('t' + site.suffix);
  f.add('T' + site.suffix.split('.').pop());
  f.add(`hosted${site.hosted}`);
  f.add(`ip${site.isIp}`);
  f.add('len' + bucket(site.label.length, 4, 8));
  f.add('subs' + (sub ? Math.min(4, sub.split('.').length) : 0));
  f.add('hyph' + Math.min(4, host.split('-').length - 1));
  f.add('dig' + bucket(digits, 2, 5));
  f.add('path' + bucket(u.pathname.length, 12, 8));
  f.add('depth' + Math.min(6, u.pathname.split('/').length - 1));
  f.add('query' + bucket(u.search.length, 20, 5));
  f.add('vowels' + bucket(letters.replace(/[^aeiouy]/g, '').length / (letters.length || 1), 0.15, 5));
  f.add('puny' + host.includes('xn--'));
  return [...f].map((s) => hash32(s) % MODEL_SIZE);
}

/** P(phishing), 0 to 1 */
export const predictUrl = (model: LinearModel, url: string): number => predict(model, urlFeatures(url));
