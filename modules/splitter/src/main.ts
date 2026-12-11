import { connect } from '@kaestnerei/module-sdk';
import { incomeTax, marginalRate, parseNum, split as calcSplit, totalTax, type Split } from './tax.ts';
import './style.css';

const eur = (n: number) => n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const eurInt = (n: number) => Math.round(n).toLocaleString('de-DE') + ' €';
const plain = (n: number) => n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (r: number, d: number) => (r * 100).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }) + ' %';
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

type State = { brutto: string; vat: string; zve: string; mode: string; church: string; basis: string; ksk: string; extras: string[]; touched: boolean };
const DEFAULTS: State = { brutto: '2.380,00', vat: '19', zve: '60.000', mode: 'single', church: '0', basis: 'marginal', ksk: '19', extras: [], touched: false };
const KEY = 'einkuenfte-splitter:v3';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
if (window.parent !== window) document.documentElement.classList.add('embedded');

const k = await connect();
let state: State = { ...DEFAULTS };
try {
  // Erst der Speicher der Kästnerei, beim ersten Mal der alte Stand aus dem Artifact im localStorage.
  const saved = (await k.storage.get<Partial<State>>(KEY)) ?? JSON.parse(localStorage.getItem(KEY) ?? 'null');
  if (saved) state = { ...DEFAULTS, ...saved };
} catch { /* Standardwerte */ }
if (!Array.isArray(state.extras)) state.extras = [];

let saveTimer: ReturnType<typeof setTimeout> | undefined;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { k.storage.set(KEY, state).catch(() => k.notify('Einstellungen konnten nicht gespeichert werden.')); }, 400);
}

const el = { brutto: $<HTMLInputElement>('brutto'), zve: $<HTMLInputElement>('zve'), ksk: $<HTMLInputElement>('ksk') };
type FieldId = keyof typeof el;
el.brutto.value = state.brutto; el.zve.value = state.zve; el.ksk.value = state.ksk;
(['vat', 'mode', 'church', 'basis'] as const).forEach((name) => {
  const r = document.querySelector<HTMLInputElement>(`input[name="${name}"][value="${state[name]}"]`);
  if (r) r.checked = true;
});

if (window.matchMedia('(min-width: 860px)').matches) ($('assume') as HTMLDetailsElement).open = true;

const rules: Record<FieldId, { max: number; hint?: string; error?: string }> = {
  brutto: { max: 1e9 },
  zve: { max: 1e9, hint: 'Gewinn abzüglich Vorsorge und Freibeträgen, nicht der Umsatz.', error: 'Bitte eine Zahl in Euro eintragen, etwa 60000.' },
  ksk: { max: 40, hint: '', error: 'Bitte einen Prozentsatz zwischen 0 und 40 eintragen.' },
};
function validity(id: FieldId) {
  const v = parseNum(el[id].value);
  if (v === null) return id === 'brutto' ? 'empty' : 'invalid';
  if (Number.isNaN(v) || v < 0 || v > rules[id].max) return 'invalid';
  return 'ok';
}
function showError(id: FieldId, on: boolean) {
  el[id].setAttribute('aria-invalid', on ? 'true' : 'false');
  if (id === 'brutto') { updateAmountError(); return; }
  const hint = $(`${id}-hint`);
  hint.textContent = (on ? rules[id].error : rules[id].hint) ?? '';
  hint.classList.toggle('error', on);
  hint.hidden = !hint.textContent;
}
(Object.keys(el) as FieldId[]).forEach((id) => {
  el[id].addEventListener('input', () => {
    if (el[id].getAttribute('aria-invalid') === 'true' && validity(id) !== 'invalid') showError(id, false);
    state[id] = el[id].value; state.touched = true; save(); render();
  });
  el[id].addEventListener('blur', () => {
    const ok = validity(id);
    showError(id, ok === 'invalid');
    if (ok === 'ok' && id !== 'ksk') {
      const v = parseNum(el[id].value)!;
      el[id].value = id === 'brutto' ? plain(v) : Math.round(v).toLocaleString('de-DE');
      state[id] = el[id].value; save();
    }
  });
});
document.querySelectorAll<HTMLInputElement>('.seg-opts input').forEach((r) => {
  r.addEventListener('change', () => { (state as Record<string, unknown>)[r.name] = r.value; state.touched = true; save(); render(); });
});

let lastSplit: Split | null = null;
const PARTS = [
  { key: 'free', name: 'Verfügbar' },
  { key: 'tax', name: 'Steuerrücklage' },
  { key: 'ksk', name: 'KSK-Rücklage' },
  { key: 'vat', name: 'MwSt.' },
] as const;
const ICON_COPY = '<svg class="i-copy" width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><rect x="6.5" y="6.5" width="10" height="10" rx="2" stroke="currentColor" stroke-width="1.75"/><path d="M13.5 3.5h-8a2 2 0 0 0-2 2v8" stroke="currentColor" stroke-width="1.75"/></svg>';
const ICON_DONE = '<svg class="i-done" width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4 10.5l4 4 8-9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const WARN = '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 2.5 18 16.5H2L10 2.5Z" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/><path d="M10 8v4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><circle cx="10" cy="14.25" r="1" fill="currentColor"/></svg>';

function extraValue(str: string) { const v = parseNum(str); return v === null || Number.isNaN(v) || v < 0 || v > 1e9 ? 0 : v; }
function extraInvalid(str: string) { const v = parseNum(str); return v !== null && (Number.isNaN(v) || v < 0 || v > 1e9); }

function render() {
  $('sample').hidden = state.touched;
  const vatRate = parseFloat(state.vat) / 100;
  const joint = state.mode === 'joint';
  const church = parseFloat(state.church);
  const zve = validity('zve') === 'ok' ? parseNum(el.zve.value)! : 0;
  const kskRate = validity('ksk') === 'ok' ? parseNum(el.ksk.value)! / 100 : 0;
  const est = incomeTax(zve, joint);
  const annual = totalTax(est, joint, church);
  const avg = zve > 0 ? annual / zve : 0;
  const marg = zve > 0 ? marginalRate(zve, joint, church) : 0;
  const rate = state.basis === 'marginal' ? marg : avg;

  $('sumline').textContent = `${eurInt(zve)} · ${joint ? 'Splitting' : 'einzeln'} · ${state.basis === 'marginal' ? 'Grenzsatz' : 'Schnitt'} ${pct(rate, 1)} · KSK ${pct(kskRate, 1).replace(',0', '')}`;
  $('figures').innerHTML = `<dt>Steuer im Jahr</dt><dd>${eurInt(annual)}</dd><dt>Grenzsteuersatz</dt><dd>${pct(marg, 1)}</dd><dt>Durchschnittssatz</dt><dd>${pct(avg, 1)}</dd>`;

  const amounts = [validity('brutto') === 'ok' ? parseNum(el.brutto.value)! : 0, ...state.extras.map(extraValue)];
  const count = amounts.filter((a) => a > 0).length;
  const brutto = amounts.reduce((a, b) => a + b, 0);
  const stack = $('stack'), notice = $('notice'), bar = $('bar'), totals = $('totals');

  if (!brutto) {
    lastSplit = null; notice.hidden = true; bar.hidden = true; totals.hidden = true;
    stack.innerHTML = '<li class="empty">Betrag eintragen, dann erscheint hier die Aufteilung.</li>';
    return;
  }
  const s = calcSplit(brutto, vatRate, rate, kskRate);
  lastSplit = s;
  const ctx: Record<string, string> = { free: '', tax: pct(rate, 1), ksk: pct(kskRate, 1).replace(',0', ''), vat: pct(vatRate, 0) };

  if (s.free < 0) {
    notice.hidden = false;
    notice.innerHTML = `${WARN}<span>Steuer- und KSK-Rücklage liegen ${eur(-s.free)} über dem Netto. Bitte KSK-Beitrag und Jahresschätzung prüfen.</span>`;
  } else notice.hidden = true;

  const parts = PARTS.filter((p) => s[p.key] > 0.004);
  bar.hidden = false;
  bar.innerHTML = parts.map((p) => `<span class="c-${p.key}" style="flex-grow:${Math.max(s[p.key], 0)}"></span>`).join('');
  stack.innerHTML = parts.map((p) => {
    const v = s[p.key];
    const label = `${p.name}${ctx[p.key] ? `, ${ctx[p.key]}` : ''}, ${plain(v)} Euro, kopieren`;
    return `<li class="li-${p.key}" data-key="${p.key}"><button type="button" class="part" aria-label="${esc(label)}">`
      + `<span class="dot c-${p.key}" aria-hidden="true"></span>`
      + `<span class="what"><b>${p.name}</b>${ctx[p.key] ? `<span class="rate">${ctx[p.key]}</span>` : ''}</span>`
      + `<span class="amt">${eur(v)}</span>`
      + `<span class="ic" aria-hidden="true">${ICON_COPY}${ICON_DONE}</span></button></li>`;
  }).join('');
  totals.hidden = false;
  totals.innerHTML = `<span>Netto <b>${eur(s.netto)}</b></span><span>Brutto <b>${eur(brutto)}</b>${count > 1 ? ` aus ${count} Rechnungen` : ''}</span>`;
}

function updateAmountError() {
  const any = el.brutto.getAttribute('aria-invalid') === 'true'
    || Array.from(document.querySelectorAll('.extra-in')).some((i) => i.getAttribute('aria-invalid') === 'true');
  $('brutto-error').hidden = !any;
}
function renderAdds(focusIndex?: number) {
  $('brutto-label').textContent = state.extras.length ? 'Rechnung 1 brutto' : 'Rechnungsbetrag brutto';
  $('adds').innerHTML = state.extras.map((v, i) => {
    const n = i + 2;
    return `<div class="add-line"><span class="plus" aria-hidden="true">+</span>`
      + `<input class="text-input extra-in" id="extra-${i}" data-i="${i}" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" aria-label="Rechnung ${n} brutto" aria-describedby="brutto-error" value="${esc(v)}">`
      + `<span class="unit" aria-hidden="true">€</span>`
      + `<button type="button" class="rm" data-i="${i}" aria-label="Rechnung ${n} entfernen" title="Entfernen"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>`;
  }).join('');
  if (focusIndex !== undefined) { const t = document.getElementById(`extra-${focusIndex}`); (t ?? $('add-btn')).focus(); }
}
$('add-btn').addEventListener('click', () => { state.extras.push(''); state.touched = true; save(); renderAdds(state.extras.length - 1); render(); });
$('adds').addEventListener('input', (e) => {
  const inp = (e.target as HTMLElement).closest<HTMLInputElement>('.extra-in'); if (!inp) return;
  state.extras[Number(inp.dataset.i)] = inp.value; state.touched = true;
  if (inp.getAttribute('aria-invalid') === 'true' && !extraInvalid(inp.value)) { inp.setAttribute('aria-invalid', 'false'); updateAmountError(); }
  save(); render();
});
$('adds').addEventListener('focusout', (e) => {
  const inp = (e.target as HTMLElement).closest<HTMLInputElement>('.extra-in'); if (!inp) return;
  const bad = extraInvalid(inp.value);
  inp.setAttribute('aria-invalid', bad ? 'true' : 'false'); updateAmountError();
  const v = parseNum(inp.value);
  if (!bad && v !== null) { inp.value = plain(v); state.extras[Number(inp.dataset.i)] = inp.value; save(); }
});
$('adds').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.rm'); if (!b) return;
  const i = Number(b.dataset.i);
  state.extras.splice(i, 1); save();
  $('live').textContent = `Rechnung ${i + 2} entfernt.`;
  renderAdds(state.extras.length ? Math.min(i, state.extras.length - 1) : -1); render();
});

// Kopieren: Betrag im deutschen Format für die Banking-App
$('stack').addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.part');
  if (!btn || !lastSplit) return;
  const key = btn.parentElement!.dataset.key as keyof Split;
  const text = plain(lastSplit[key]);
  const name = btn.querySelector('.what b')!.textContent ?? '';
  const done = () => {
    btn.classList.add('done');
    $('live').textContent = `${name}: ${text} Euro kopiert.`;
    k.notify(`${name}: ${text} € kopiert`);
    setTimeout(() => btn.classList.remove('done'), 1600);
  };
  const fallback = () => {
    const range = document.createRange(); range.selectNodeContents(btn.querySelector('.amt')!);
    const sel = window.getSelection(); sel?.removeAllRanges(); sel?.addRange(range);
    $('live').textContent = 'Betrag markiert. Mit Strg+C oder Cmd+C kopieren.';
  };
  try { navigator.clipboard.writeText(text).then(done, fallback); } catch { fallback(); }
});

renderAdds();
render();
