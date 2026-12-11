import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'wouter';
import { findModule } from '../../modules.config.ts';
import { fristen as berechneFristen } from '../../shared/fristen.ts';
import { api } from '../api.ts';
import { Favicon } from '../components/Favicon.tsx';
import { Icon } from '../components/Icon.tsx';
import { addDays, fmtDate, fmtRel, fmtTime, fromIso, today, WT, ZAHL } from '../format.ts';
import { useStore } from '../store.tsx';

type Source<T> = { ok: true; data: T } | { ok: false; reason: 'nicht-verbunden' | 'fehler'; message: string };
type Termin = { start: string; end?: string; allDay: boolean; title: string; calendar: string };
type Dienst = { name: string; status: string; healthy: boolean; url?: string };
type PR = { title: string; repo: string; number: number; url: string; updatedAt: string };
type StartData = { termine: Source<Termin[]>; dienste: Source<Dienst[]>; prs: Source<PR[]> };

// Letzter Stand bleibt für die Sitzung erhalten, damit der Start beim Zurückkehren sofort steht.
let lastStart: StartData | null = null;

const PIN_LIMIT = 8;
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
/** Liegt der Termin an diesem Tag? Mehrtägige zählen an jedem Tag; DTEND ganztägiger Termine ist exklusiv. */
const covers = (t: Termin, d: Date) => {
  const dayStart = new Date(d); dayStart.setHours(0, 0, 0, 0);
  const dayEnd = addDays(dayStart, 1);
  const start = t.allDay ? fromIso(t.start) : new Date(t.start);
  const end = t.end ? (t.allDay ? fromIso(t.end) : new Date(t.end)) : t.allDay ? addDays(start, 1) : new Date(start.getTime() + 1);
  return start < dayEnd && end > dayStart;
};

export function Start() {
  const { zugaenge, sammlungen, recent, touch, ready } = useStore();
  const [data, setData] = useState<StartData | null>(lastStart);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api<StartData>('/start').then((d) => { lastStart = d; if (alive) setData(d); }).catch((e) => alive && setErr((e as Error).message));
    return () => { alive = false; };
  }, []);

  // Fristen rechnet der Browser selbst: sofort da und immer in der Ortszeit des Geräts.
  const t0 = today();
  const fristen = berechneFristen(t0, 7);
  const naechsteFrist = berechneFristen(addDays(t0, 7), 400)[0] ?? null;
  const termine = data?.termine.ok ? data.termine.data : [];
  const elster = zugaenge.find((z) => /elster/i.test(z.name) || /elster\.de/.test(z.url));

  // Lagesatz
  const due = fristen.filter((f) => sameDay(fromIso(f.date), t0)).length;
  const now = new Date();
  const nextEv = termine.find((t) => !t.allDay && sameDay(new Date(t.start), t0) && new Date(t.start) > now);
  const dienste = data?.dienste.ok ? data.dienste.data : null;
  const kaputt = dienste?.filter((d) => !d.healthy) ?? [];
  const lead = [
    due ? `${ZAHL[due] ?? due} ${due === 1 ? 'Frist' : 'Fristen'} bis Mitternacht` : 'Heute keine Frist',
    !data ? null : data.termine.ok ? (nextEv ? `nächster Termin um ${fmtTime(nextEv.start)}` : 'heute keine Termine mehr') : null,
    dienste ? (kaputt.length ? `${kaputt.length === 1 ? 'ein Dienst braucht' : `${kaputt.length} Dienste brauchen`} Aufmerksamkeit` : 'alle Dienste laufen') : null,
  ].filter(Boolean).join(', ') + '.';

  const days = Array.from({ length: 7 }, (_, i) => addDays(t0, i)).map((d, i) => {
    const f = fristen.filter((x) => sameDay(fromIso(x.date), d));
    const e = termine.filter((x) => covers(x, d));
    if (!f.length && !e.length) return null;
    const label = i === 0 ? `${WT[d.getDay()]}, heute` : i === 1 ? `${WT[d.getDay()]}, morgen` : WT[d.getDay()];
    return (
      <div className="day" key={d.toISOString()}>
        <div className="dn"><strong className="num">{d.getDate()}</strong><span>{label}</span></div>
        <div>
          {f.map((x) => elster ? (
            <a key={x.title} className="ev" href={elster.url} target="_blank" rel="noopener noreferrer" onClick={() => touch('zugang', elster.id)}
              aria-label={`${x.title}, fällig ${i === 0 ? 'heute' : `am ${fmtDate(d)}`} bis 23:59, ELSTER öffnen`}>
              <span className="tm num">23:59</span><b>{x.title}</b><span className="tag due">Frist</span><Icon name="arrow-up-right" size={18} className="go" />
            </a>
          ) : (
            <div key={x.title} className="ev"><span className="tm num">23:59</span><b>{x.title}</b><span className="tag due">Frist</span><span /></div>
          ))}
          {e.map((x, k) => (
            <div key={`${x.start}${k}`} className="ev"><span className="tm num">{x.allDay ? 'ganztags' : fmtTime(x.start)}</span><span>{x.title}</span><span className="tag">{x.calendar}</span><span /></div>
          ))}
        </div>
      </div>
    );
  }).filter(Boolean);

  const recentRows = recent.map((r) => {
    if (r.kind === 'tool') {
      const m = findModule(r.refId); if (!m) return null;
      return <Link key={`t${m.id}`} className="row ic" href={`/werkzeug/${m.id}`}><Icon name={m.icon} /><span className="t"><b>{m.name}</b><span className="sec">Werkzeug</span></span><span className="sec">{fmtRel(r.at)}</span><Icon name="arrow-up-right" size={18} className="go" /></Link>;
    }
    if (r.kind === 'coll') {
      const s = sammlungen.find((x) => x.id === r.refId); if (!s) return null;
      return <Link key={`c${s.id}`} className="row ic" href={`/sammlung/${s.id}`}><Icon name={s.icon} /><span className="t"><b>{s.name}</b><span className="sec">Sammlung</span></span><span className="sec">{fmtRel(r.at)}</span><Icon name="arrow-up-right" size={18} className="go" /></Link>;
    }
    const z = zugaenge.find((x) => x.id === r.refId); if (!z) return null;
    return <a key={`z${z.id}`} className="row ic" href={z.url} target="_blank" rel="noopener noreferrer" onClick={() => touch('zugang', z.id)}><Icon name="bookmark" /><span className="t"><b>{z.name}</b><span className="sec">Zugang</span></span><span className="sec">{fmtRel(r.at)}</span><Icon name="arrow-up-right" size={18} className="go" /></a>;
  }).filter(Boolean).slice(0, 4);

  const allPins = zugaenge.filter((z) => z.pinned);
  const pins = allPins.slice(0, PIN_LIMIT);

  return (
    <div className="view">
      <div>
        <h1 className="mega disp">Heute</h1>
        <p className="lead" aria-live="polite">{err ? 'Der Tagesüberblick ließ sich nicht laden.' : lead || ' '}</p>
      </div>
      <div className="cols">
        <div className="stack">
          <section className="tile" aria-labelledby="t-ag">
            <div className="th"><Icon name="calendar-days" size={22} /><h2 id="t-ag">Termine und Fristen</h2><span className="sec r">nächste 7 Tage</span></div>
            {days}
            {!data ? <div className="skel" /> : !days.length ? <p className="hint">Nichts in den nächsten sieben Tagen.</p> : null}
            {data && !data.termine.ok ? <p className="hint">{data.termine.message}{data.termine.reason === 'nicht-verbunden' ? ' Fristen werden trotzdem berechnet.' : ''}</p> : null}
            {naechsteFrist ? <p className="next"><span>Nächste Frist danach</span><span className="num">{fmtDate(fromIso(naechsteFrist.date))} · {naechsteFrist.title}</span></p> : null}
          </section>
          <section className="tile" aria-labelledby="t-zu">
            <div className="th"><h2 id="t-zu">Zuletzt benutzt</h2></div>
            {!ready ? <><div className="skel" /><div className="skel" /></> : recentRows.length ? recentRows : <p className="hint">Hier erscheint, was du zuletzt geöffnet hast.</p>}
          </section>
        </div>
        <div className="stack">
          <SourceTile id="t-ds" icon="server" title="Dienste" source="Coolify" src={data?.dienste} render={(list: Dienst[]) => list.map((d) => {
            const inner = <><span className="t"><b><span className={d.healthy ? 'dot' : 'dot bad'} aria-hidden="true" />{d.name}</b><span className="sec">{d.status.replace(':', ' · ')}</span></span><span /></>;
            return d.url ? <a key={d.name} className="row" href={d.url} target="_blank" rel="noopener noreferrer">{inner}<Icon name="arrow-up-right" size={18} className="go" /></a>
              : <div key={d.name} className="row">{inner}<span /></div>;
          })} />
          <SourceTile id="t-gh" icon="git-pull-request" title="Offene Pull Requests" source="GitHub" src={data?.prs} render={(list: PR[]) => list.length ? list.map((p) => (
            <a key={p.url} className="row" href={p.url} target="_blank" rel="noopener noreferrer"><span className="t"><b>{p.title}</b><span className="sec">{p.repo} · #{p.number}</span></span><span className="sec">{fmtRel(p.updatedAt)}</span><Icon name="arrow-up-right" size={18} className="go" /></a>
          )) : <p className="hint">Keine offenen Pull Requests.</p>} />
          <section className="tile" aria-labelledby="t-pin">
            <div className="th"><Icon name="pin" size={22} /><h2 id="t-pin">Angeheftet</h2><Link className="more" href="/zugaenge">{ready ? `Alle ${zugaenge.length}` : 'Alle'}<Icon name="arrow-right" size={16} /></Link></div>
            {!ready ? <><div className="skel" /><div className="skel" /></> : pins.length ? (
              <div className="pins">
                {pins.map((z, i) => (
                  <a key={z.id} className="fav" href={z.url} target="_blank" rel="noopener noreferrer" style={{ animationDelay: `${Math.min(i * 18, 220)}ms` }} onClick={() => touch('zugang', z.id)} aria-label={`${z.name} öffnen`}>
                    <Favicon name={z.name} url={z.url} /><b>{z.name}</b><Icon name="arrow-up-right" size={18} className="go" />
                  </a>
                ))}
                {allPins.length > PIN_LIMIT ? <Link className="fav more-pins" href="/zugaenge"><b>{allPins.length - PIN_LIMIT} weitere</b><Icon name="arrow-right" size={18} className="go" /></Link> : null}
              </div>
            ) : <p className="hint">Noch nichts angeheftet. In den <Link href="/zugaenge">Zugängen</Link> lässt sich jeder Eintrag anheften.</p>}
          </section>
        </div>
      </div>
    </div>
  );
}

function SourceTile<T>({ id, icon, title, source, src, render }: {
  id: string; icon: string; title: string; source: string; src: Source<T> | undefined; render(data: T): ReactNode;
}) {
  // Nicht verbundene Quellen nehmen keinen Platz weg, bis sie eingerichtet sind.
  if (src && !src.ok && src.reason === 'nicht-verbunden') return null;
  return (
    <section className="tile" aria-labelledby={id}>
      <div className="th"><Icon name={icon} size={22} /><h2 id={id}>{title}</h2><span className="sec r">{source}</span></div>
      {!src ? <><div className="skel" /><div className="skel" /></> : src.ok ? render(src.data) : <p className="hint">{src.message}</p>}
    </section>
  );
}
