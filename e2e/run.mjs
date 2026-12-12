// Durchlauf aller Hauptabläufe im echten Browser gegen einen laufenden Server.
// Aufruf: E2E_URL=http://localhost:3000 SETUP_CODE=… node e2e/run.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BASE = process.env.E2E_URL ?? 'http://localhost:3000';
const CODE = process.env.SETUP_CODE ?? 'lokal-setup-code-123';
const OUT = 'e2e/out';
mkdirSync(OUT, { recursive: true });

function png(path, w, h, rgb) {
  const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.concat(Array.from({ length: h }, () => Buffer.concat([Buffer.from([0]), Buffer.from(Array(w).fill(rgb).flat())])));
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

const log = [];
let failures = 0;
const ok = (cond, what) => { log.push(`${cond ? 'OK    ' : 'FEHLER'} ${what}`); if (!cond) failures++; };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });

const cdp = await ctx.newCDPSession(page);
await cdp.send('WebAuthn.enable');
await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });

let n = 0;
const shot = async (name) => { await page.waitForTimeout(250); await page.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-${name}.png` }); };

try {
  // Anmeldung
  await page.goto(BASE);
  await page.waitForSelector('.login');
  await shot('login');
  const hasSetup = await page.locator('#setup-code').count();
  if (hasSetup) {
    await page.fill('#setup-code', 'falsch-falsch-falsch');
    await page.click('button[type=submit]');
    await page.waitForSelector('.formerr');
    ok((await page.textContent('.formerr')).includes('stimmt nicht'), 'Falscher Einrichtungscode wird abgelehnt');
    await page.fill('#setup-code', CODE);
    await page.click('button[type=submit]');
  } else {
    await page.click('text=Mit Passkey anmelden');
  }
  await page.waitForSelector('h1.mega', { timeout: 15000 });
  await page.waitForSelector('h1:has-text("Heute")', { timeout: 15000 });
  ok(true, 'Nach Passkey-Registrierung steht Start mit „Heute“');
  await page.waitForSelector('.lead:not(:empty)');
  await page.waitForTimeout(600);
  ok((await page.textContent('.lead')).length > 5, `Lagesatz: ${await page.textContent('.lead')}`);
  await shot('start-leer');

  // Zugänge anlegen
  await page.click('a.nv[href="/zugaenge"]');
  await page.waitForSelector('text=Noch keine Zugänge');
  const add = async (url, name, tag, pin) => {
    await page.click('text=Zugang hinzufügen >> nth=0');
    await page.waitForSelector('dialog[open] #z-url');
    await page.fill('#z-url', url);
    await page.press('#z-url', 'Tab');
    if (name) await page.fill('#z-name', name);
    await page.fill('#z-tag', tag);
    if (pin) await page.check('dialog[open] input[type=checkbox]');
    await page.click('dialog[open] button[type=submit]');
    await page.waitForSelector('dialog[open]', { state: 'detached' }).catch(() => {});
    await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  };
  await add('elster.de', 'ELSTER', 'Behörden', true);
  await add('github.com', '', 'Code und Hosting', true);
  await add('https://www.kuenstlersozialkasse.de', 'Künstlersozialkasse', 'Behörden', false);
  ok(await page.locator('.fav').count() === 3, 'Drei Zugänge angelegt');
  ok(await page.locator('.fav b:text-is("Github")').count() === 1, 'Name wird aus der Adresse vorgeschlagen (Github)');
  ok(await page.locator('.zsec h2').count() === 2, 'Zwei Gruppen');
  // Validierung
  await page.click('text=Zugang hinzufügen >> nth=0');
  await page.click('dialog[open] button[type=submit]');
  ok(await page.locator('dialog[open] .err').count() >= 2, 'Leeres Formular zeigt Fehler');
  await page.fill('#z-url', 'elster.de');
  await page.waitForTimeout(100);
  ok((await page.locator('dialog[open] .help').textContent() ?? '').includes('ELSTER'), 'Dublette wird angezeigt');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  // Filter
  await page.click('.chip:has-text("Behörden")');
  ok(await page.locator('.fav').count() === 2, 'Filter Behörden zeigt 2');
  await page.click('.chip:has-text("Alle")');
  await shot('zugaenge');
  // Bearbeiten + Löschen + Rückgängig
  await page.hover('.card-wrap:has-text("Künstlersozialkasse")');
  await page.click('[aria-label="Künstlersozialkasse bearbeiten"]');
  await page.fill('#z-name', 'KSK');
  await page.click('dialog[open] button[type=submit]');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  ok(await page.locator('.fav >> text=KSK').count() === 1, 'Umbenennen klappt');
  await page.hover('.card-wrap:has-text("KSK")');
  await page.click('[aria-label="KSK bearbeiten"]');
  await page.click('dialog[open] >> text=Löschen');
  await page.waitForSelector('.toast >> text=Rückgängig');
  ok(await page.locator('.fav').count() === 2, 'Löschen entfernt Karte');
  await page.click('.toast >> text=Rückgängig');
  await page.waitForTimeout(400);
  ok(await page.locator('.fav').count() === 3, 'Rückgängig stellt wieder her');
  // Anheften umschalten
  await page.hover('.card-wrap:has-text("KSK")');
  await page.click('[aria-label="KSK auf Start anheften"]');
  await page.waitForTimeout(300);
  await page.reload();
  await page.waitForSelector('.fav');
  ok(await page.locator('[aria-label="KSK vom Start lösen"]').count() === 1, 'Anheften bleibt nach Neuladen');

  // Sammlung
  await page.click('.grp button[aria-label="Neue Sammlung anlegen"]');
  await page.fill('#coll-name', 'UI-Referenzen');
  await page.click('dialog[open] button[type=submit]');
  await page.waitForSelector('h1:has-text("UI-Referenzen")');
  ok(page.url().includes('/sammlung/'), 'Neue Sammlung öffnet sich');
  png(`${OUT}/a.png`, 320, 200, [15, 98, 254]); png(`${OUT}/b.png`, 200, 300, [250, 180, 120]); writeFileSync(`${OUT}/c.txt`, 'kein bild');
  await page.setInputFiles('input[type=file]', [`${OUT}/a.png`, `${OUT}/b.png`, `${OUT}/c.txt`]);
  await page.waitForFunction(() => document.querySelectorAll('.item img').length === 2, null, { timeout: 15000 });
  ok(true, 'Zwei Bilder hochgeladen');
  ok(await page.locator('.toast >> text=kein Bild').count() + await page.locator('.toast >> text=keine Bilder').count() >= 1, 'Nicht-Bild wird gemeldet');
  await page.click('button:has-text("Notiz")');
  await page.fill('#it-title', 'Produktshot');
  await page.fill('#it-text', 'Brushed aluminium product on seamless warm grey');
  await page.keyboard.press('Control+Enter');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  await page.click('.acts button:has-text("Link")');
  await page.fill('#it-url', 'tendril.studio');
  await page.click('dialog[open] button[type=submit]');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  ok(await page.locator('.item').count() === 4, 'Vier Einträge in der Sammlung');
  ok((await page.textContent('.nv[aria-current=page] .n')) === '4', 'Zähler in der Leiste stimmt');
  await page.waitForTimeout(500);
  await shot('sammlung');
  // Lightbox
  await page.click('.item >> nth=1');
  await page.waitForSelector('dialog.lb[open]');
  const c1 = await page.textContent('.lb .c');
  await page.keyboard.press('ArrowRight');
  const c2 = await page.textContent('.lb .c');
  ok(c1 !== c2, `Lightbox blättert (${c1} → ${c2})`);
  await shot('lightbox');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  // Eintrag löschen + rückgängig
  await page.hover('.item-wrap >> nth=0');
  await page.click('.item-wrap >> nth=0 >> [title="Löschen"]');
  await page.waitForTimeout(300);
  ok(await page.locator('.item').count() === 3, 'Eintrag gelöscht');
  await page.click('.toast >> text=Rückgängig');
  await page.waitForTimeout(400);
  ok(await page.locator('.item').count() === 4, 'Eintrag wiederhergestellt');

  // Suche
  await page.keyboard.press('/');
  await page.keyboard.type('alumin');
  await page.waitForSelector('.opt', { timeout: 5000 });
  ok((await page.textContent('.res')).includes('Produktshot'), 'Suche findet Notiztext');
  await page.fill('input[type=search]', 'split');
  await page.waitForTimeout(250);
  await shot('suche');
  await page.keyboard.press('Enter');
  await page.waitForSelector('h1:has-text("Einkünfte-Splitter")');
  ok(page.url().endsWith('/werkzeug/splitter'), 'Enter öffnet den Splitter');

  // Modul
  const frame = page.frameLocator('iframe[title="Einkünfte-Splitter"]');
  await frame.locator('#brutto').waitFor({ timeout: 10000 });
  await page.waitForTimeout(800);
  await frame.locator('#brutto').fill('1190');
  await frame.locator('#brutto').press('Tab');
  await page.waitForTimeout(300);
  const free = await frame.locator('.li-free .amt').textContent();
  ok(Boolean(free && /€/.test(free)), `Splitter rechnet: Verfügbar ${free}`);
  const h = await page.evaluate(() => document.querySelector('iframe')?.getBoundingClientRect().height);
  ok(h > 500, `iframe passt seine Höhe an (${h}px)`);
  await page.waitForTimeout(700);
  await shot('splitter');
  // Speicher im Modul-Schema: Neu laden, Wert bleibt
  await page.reload();
  await frame.locator('#brutto').waitFor();
  await page.waitForTimeout(800);
  ok((await frame.locator('#brutto').inputValue()) === '1.190,00', 'Splitter-Eingabe bleibt im Modulspeicher erhalten');
  ok(await frame.locator('h1.standalone').isHidden(), 'Modul blendet eigenen Titel eingebettet aus');

  // Brandboards: Board öffnen, Format wählen, Wert kopieren, Reiter per Adresse, Suche der Hülle, HTML-Export
  await page.goto(`${BASE}/werkzeug/brandboards`);
  const bb = page.frameLocator('iframe[title="Brandboards"]');
  const modOrigin = new URL(await page.getAttribute('iframe[title="Brandboards"]', 'src')).origin;
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: modOrigin });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(BASE).origin });
  await bb.locator('.bk[data-pfad="/rheinmetall"] svg').waitFor({ timeout: 10000 });
  ok((await bb.locator('.bk[data-pfad="/rheinmetall"] .bname').textContent()) === 'Rheinmetall', 'Übersicht zeigt Rheinmetall als Karte mit Logo und Namen');
  await shot('brandboard-uebersicht');
  await bb.locator('.bk[data-pfad="/rheinmetall"]').click();
  await bb.locator('[data-reiter="farben"][aria-current=page]').waitFor();
  await page.waitForFunction(() => location.pathname === '/werkzeug/brandboards/rheinmetall/farben', null, { timeout: 5000 });
  ok(true, 'Board Rheinmetall öffnet, Adresse zeigt Board und Reiter');
  await bb.locator('[data-format="RAL"]').click();
  await bb.locator('button.chip[data-wert="mittelblau"]').click();
  await page.waitForSelector('.toasts .toast >> text=RAL 5015', { timeout: 5000 });
  ok(true, 'RM Mittelblau als RAL 5015 kopiert (Meldung der Hülle)');
  const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => null);
  ok(clip === null || clip === 'RAL 5015', `Zwischenablage: ${clip ?? 'nicht lesbar'}`);
  ok(page.url().includes('format=RAL'), 'Kopierformat steht in der Adresse');
  await shot('brandboard-farben');
  // Reiter Logo über seine Adresse
  await page.goto(`${BASE}/werkzeug/brandboards/rheinmetall/logo?logo=din-a3`);
  await bb.locator('[data-reiter="logo"][aria-current=page]').waitFor({ timeout: 10000 });
  ok(await bb.locator('[data-wahl="logo"][data-wert-wahl="din-a3"][aria-pressed=true]').count() === 1, 'Adresse öffnet Reiter Logo mit DIN A3');
  ok((await bb.locator('.kv').first().textContent()).includes('70 mm'), 'Logo A3: 70 mm');
  await bb.locator('[data-wahl="logo"][data-wert-wahl="din-a4"]').click();
  const kv = await bb.locator('.kv').first().textContent();
  ok(['50 mm', '10 / 5 mm', '20 / 15 mm', '12,5 / 7,5 mm', '68 mm'].every((x) => kv.includes(x)), 'Logo A4: 50 mm, Schutzraum 10/5, 20/15, 12,5/7,5 mm, Claim 68 mm');
  await page.waitForFunction(() => location.search.includes('logo=din-a4'));
  ok(true, 'Formatwahl im Logo-Reiter steht in der Adresse');
  await shot('brandboard-logo');
  // Suche im Board: die ganze Trefferzeile springt zum Fund
  await bb.locator('.bsearch input').fill('beschilderung');
  await bb.locator('.results .hit').first().click({ position: { x: 24, y: 24 } });
  await bb.locator('[data-reiter="print-messe"][aria-current=page]').waitFor({ timeout: 5000 });
  ok(true, 'Suche im Board springt per Klick auf die Zeile in den Reiter');
  // Die Hülle zieht die Höhe des Rahmens nach; danach muss das Sprungziel im Fenster stehen.
  await page.waitForTimeout(900);
  const zielbox = await bb.locator('.ziel').first().boundingBox();
  ok(!!zielbox && zielbox.y >= 0 && zielbox.y < page.viewportSize().height - 40, `Sprungziel steht im sichtbaren Bereich (y ${Math.round(zielbox?.y ?? -1)})`);
  // Suche der Hülle springt zum Wert
  await page.click('.search input[type=search]');
  await page.keyboard.type('5015');
  await page.waitForSelector('.opt:has-text("RAL 5015")', { timeout: 5000 });
  ok((await page.textContent('.res')).includes('in Brandboards · Rheinmetall · Farben'), 'Suche zeigt Treffer in Brandboards mit Kunde und Reiter');
  await shot('brandboard-suche');
  await page.click('.opt:has-text("RAL 5015")');
  await page.waitForFunction(() => location.pathname.endsWith('/rheinmetall/farben') && location.search.includes('wert=mittelblau'));
  await bb.locator('[data-reiter="farben"][aria-current=page]').waitFor();
  ok(await bb.locator('[data-format="RAL"][aria-pressed=true]').count() === 1, 'Sprung stellt Kopierformat RAL ein');
  ok((await bb.locator('button.chip[data-wert="mittelblau"] .val').textContent()) === 'RAL 5015', 'Sprung zeigt RM Mittelblau mit RAL 5015');
  // HTML-Export
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), bb.locator('[data-aktion="export"]').click()]);
  const datei = `${process.cwd()}/${OUT}/brandboard-export.html`;
  await dl.saveAs(datei);
  ok(dl.suggestedFilename() === 'Brandboard-Rheinmetall.html', `Export heißt ${dl.suggestedFilename()}`);
  const ex = await ctx.newPage();
  const exErr = [];
  ex.on('pageerror', (e) => exErr.push(String(e)));
  await ex.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await ex.goto(`file://${datei}`);
  await ex.waitForSelector('button.chip[data-wert="mittelblau"]');
  ok(await ex.locator('.wn, .wh, .intern').count() === 0, 'Export enthält keine internen Hinweise im Dokument');
  ok(!readFileSync(datei, 'utf8').includes('_Brand_Rheinmetall'), 'Exportdatei enthält keinen Pfad aus dem Markenordner');
  await ex.fill('.bsearch input', 'farbtafel');
  await ex.waitForSelector('.results');
  ok(await ex.locator('.results .hit').count() === 0, 'Export findet interne Hinweise nicht');
  await ex.fill('.bsearch input', '');
  await ex.waitForSelector('button.chip[data-wert="mittelblau"]');
  await ex.click('[data-reiter="logo"]');
  ok((await ex.textContent('.kv')).includes('50 mm') && exErr.length === 0, 'Export läuft offline, mit Reitern und Rechnern');
  await ex.close();

  // Start mit Daten
  await page.click('a.nv[href="/"]');
  await page.waitForSelector('.pins .fav');
  ok(await page.locator('.pins .fav').count() === 3, 'Drei angeheftete Zugänge auf Start');
  ok(await page.locator('#t-zu ~ * , .tile:has(#t-zu) .row').count() >= 2, 'Zuletzt benutzt listet Einträge');
  await page.waitForTimeout(300);
  await shot('start');

  // Mobil
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  await shot('mobil-start');
  await page.click('.menu-btn');
  await page.waitForTimeout(300);
  await shot('mobil-menue');
  await page.click('.rail a.nv[href="/zugaenge"]');
  await page.waitForTimeout(300);
  ok(!(await page.locator('.rail.open').count()), 'Schublade schließt nach Navigation');
  await shot('mobil-zugaenge');
  await page.setViewportSize({ width: 1440, height: 1000 });

  // Sammlung löschen
  await page.click('.rail a.nv:has-text("UI-Referenzen")');
  await page.click('[aria-label="Sammlung löschen"]');
  await page.click('dialog[open] button:has-text("Löschen")');
  await page.waitForSelector('h1:has-text("Heute")');
  ok(await page.locator('.rail a.nv:has-text("UI-Referenzen")').count() === 0, 'Sammlung gelöscht');
  await page.click('.toast >> text=Rückgängig');
  await page.waitForSelector('.rail a.nv:has-text("UI-Referenzen")');
  ok(true, 'Sammlung wiederhergestellt');

  // Abmelden, wieder anmelden
  await page.click('text=Abmelden');
  await page.waitForSelector('.login');
  await page.click('text=Mit Passkey anmelden');
  await page.waitForSelector('h1:has-text("Heute")');
  ok(true, 'Abmelden und Passkey-Anmeldung');
} catch (e) {
  failures++;
  log.push(`ABBRUCH ${e.message.split('\n')[0]}`);
  await shot('abbruch').catch(() => {});
}
ok(errors.length === 0, `Keine Fehler in der Konsole${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
console.log(log.join('\n'));
console.log(`\n${failures ? failures + ' Fehler' : 'Alles grün'}`);
process.exit(failures ? 1 : 0);
