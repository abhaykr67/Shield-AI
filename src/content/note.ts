// note.ts — the one warning box used on web pages, in mail and in chats.
// It lives in a shadow root so that page styles cannot change it. Page, link and message
// content only ever goes in as text, never as HTML: it is attacker-controlled.
import type { ThreatReason } from '../shared/types';
import { levelFor, VERDICT } from '../shared/verdict';

const CSS = `
:host { all: initial; }
.note {
  --ink: #17231e; --muted: #56645d; --paper: #ffffff; --line: #d7dfda; --tone: #1b7f4b;
  box-sizing: border-box; font: 14px/1.45 system-ui, "Segoe UI", "Nirmala UI", sans-serif; color: var(--ink);
  background: var(--paper); border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px; text-align: left;
}
.note.caution { --tone: #8f5200; --line: #ecc98a; --paper: #fffaf0; }
.note.danger { --tone: #b3261e; --line: #efb0aa; --paper: #fff6f5; }
.note.floating { box-shadow: 0 6px 24px rgba(10, 25, 18, .22); }
@media (prefers-color-scheme: dark) {
  .note { --ink: #e9f0ec; --muted: #a3b2aa; --paper: #18211d; --line: #33413a; --tone: #5fd39a; }
  .note.caution { --tone: #ffc46b; --line: #6b5025; --paper: #241d11; }
  .note.danger { --tone: #ff9a90; --line: #7a3630; --paper: #2a1614; }
}
.top { display: flex; align-items: center; gap: 8px; }
svg { flex: none; width: 18px; height: 18px; fill: var(--tone); }
.verdict { color: var(--tone); font-weight: 650; }
.what { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.score { color: var(--muted); font-size: 12px; white-space: nowrap; }
ul { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 7px; }
li b { font-weight: 600; }
li span { color: var(--muted); }
q { display: block; margin-top: 1px; overflow-wrap: anywhere; font-style: italic; }
.advice { margin: 10px 0 0; font-weight: 600; }
details { margin-top: 6px; }
summary { cursor: pointer; color: var(--muted); }
button { font: inherit; cursor: pointer; color: inherit; background: none; border: 1px solid var(--line); border-radius: 7px; padding: 5px 12px; }
button.x { border: 0; padding: 2px 6px; color: var(--muted); }
button.main { background: var(--tone); border-color: var(--tone); color: var(--paper); }
button:focus-visible, summary:focus-visible { outline: 2px solid var(--tone); outline-offset: 2px; }
.actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
`;

export interface NoteOptions {
  id?: string;
  className?: string;
  /** null: could not be checked */
  score: number | null;
  /** What was checked, for example "this link" */
  what?: string;
  reasons?: ThreatReason[];
  advice?: string | null;
  /** Reasons start folded away behind "Why?" */
  folded?: boolean;
  closable?: boolean;
  actions?: Array<{ label: string; main?: boolean; run: () => void }>;
  /** CSS for a box that floats over the page; without it the box sits in the text */
  position?: string;
}

const SVG = 'http://www.w3.org/2000/svg';
export function shield(): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', 'M12 1.8 3.5 5v6.2c0 5.1 3.5 9.5 8.5 11 5-1.5 8.5-5.9 8.5-11V5L12 1.8Z');
  svg.append(path);
  return svg;
}

function el(tag: string, className: string, text = ''): HTMLElement {
  const e = document.createElement(tag);
  if (className) e.className = className;
  e.textContent = text;
  return e;
}

/** An element with its own shadow root. Style sheets added this way also work under strict page policies. */
export function shadowHost(css: string, style: string): { host: HTMLElement; root: ShadowRoot } {
  const host = document.createElement('div');
  host.style.cssText = `display:block;${style}`;
  const root = host.attachShadow({ mode: 'open' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  root.adoptedStyleSheets = [sheet];
  return { host, root };
}

function reasonList(reasons: ThreatReason[]): HTMLElement {
  const list = el('ul', '');
  for (const r of reasons.slice(0, 4)) {
    const item = el('li', '');
    item.append(el('b', '', r.label));
    if (r.quote) item.append(el('q', '', r.quote));
    if (r.description) item.append(r.quote ? '' : ' ', el('span', '', r.description));
    list.append(item);
  }
  return list;
}

export function createNote(o: NoteOptions): HTMLElement {
  const level = o.score === null ? 'caution' : levelFor(o.score);
  const { host, root } = shadowHost(CSS, o.position ? `position:fixed;z-index:2147483647;${o.position}` : 'margin:8px 0;');
  if (o.id) host.id = o.id;
  if (o.className) host.className = o.className;

  const note = el('div', `note ${level}${o.position ? ' floating' : ''}`);
  note.setAttribute('role', level === 'danger' ? 'alert' : 'status');
  const top = el('div', 'top');
  const what = el('span', 'what');
  what.append(el('span', 'verdict', o.score === null ? 'Not checked' : VERDICT[level]), o.what ? ` ${o.what}` : '');
  top.append(shield(), what);
  if (o.score !== null && level !== 'safe') top.append(el('span', 'score', `Risk ${o.score}/100`));
  if (o.closable) {
    const x = el('button', 'x', '✕');
    x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', () => host.remove());
    top.append(x);
  }
  note.append(top);

  if (level !== 'safe' && o.reasons?.length) {
    if (o.folded) {
      const details = el('details', '');
      details.append(el('summary', '', `Why? ${o.reasons[0]!.label}`), reasonList(o.reasons));
      note.append(details);
    } else {
      note.append(reasonList(o.reasons));
    }
  }
  if (o.advice) note.append(el('p', 'advice', o.advice));
  if (o.actions) {
    const actions = el('div', 'actions');
    for (const a of o.actions) {
      const b = el('button', a.main ? 'main' : '', a.label);
      b.addEventListener('click', a.run);
      actions.append(b);
    }
    note.append(actions);
  }
  root.append(note);
  return host;
}
