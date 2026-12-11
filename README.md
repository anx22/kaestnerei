# Kästnerei

Private Verwaltung von Mike Kästner: Start mit Fristen und Terminen, Zugänge,
Sammlungen und Werkzeuge als Module. Läuft als ein Container auf dem Hostinger-VPS
über Coolify.

## Aufbau

```
server/            Hono auf Node: Anmeldung, API, Auslieferung von Hülle und Modulen
src/               Hülle (React 19, Vite): Start, Zugänge, Sammlungen, Werkzeug-Rahmen
shared/            Typen und Fristenrechnung für Server und Hülle
modules/<id>/      ein Werkzeug je Ordner, eigener Build, eigenes Design
packages/module-sdk  Vertrag zwischen Hülle und Modul (postMessage-Bridge, Speicher)
modules.config.ts  Steckbriefe aller Werkzeuge
drizzle/           Migrationen für das Schema `core`
```

**Zwei Ursprünge, ein Prozess.** Die Hülle läuft unter `APP_ORIGIN`, die Module unter
`MODULE_ORIGIN`. Der Server unterscheidet am Host-Header. Ein Modul läuft im iframe auf
eigenem Ursprung und kommt weder an das Sitzungs-Cookie noch an das CSS der Hülle. Es
bekommt von der Hülle ein Token für 15 Minuten, das nur für seine eigenen Routen unter
`MODULE_ORIGIN/api/<id>/` gilt. Untereinander teilen sich die Module diesen einen
Ursprung; ein Modul ist deshalb Code aus diesem Repo und nie fremder Code.

**Daten.** Postgres mit Schema `core` für die Hülle und `m_<id>` je Modul. Bilder liegen
auf dem Volume unter `DATA_DIR/media`, dreifach: Original, Ansicht (1600 px WebP),
Vorschau (640 px WebP). Gelöschtes liegt einen Tag im Papierkorb, damit „Rückgängig“
auch nach dem Schließen der Meldung über die Datenbank geht.

**Anmeldung.** Nur Passkeys mit Bestätigung am Gerät, für genau eine Person. Einen
Passkey anlegen kann, wer angemeldet ist oder den `SETUP_CODE` kennt. Fehlversuche mit
dem Code werden je IP gebremst. Schreibende Anfragen nimmt der Server nur von der Hülle
selbst an (Origin und Sec-Fetch-Site).

**Zeit.** Der Container läuft mit `TZ=Europe/Berlin`. Fristen rechnet der Browser selbst,
Termine und Dienste liefert `/api/start` mit höchstens 2,5 s Wartezeit je Quelle und
danach aus dem Zwischenspeicher.

## Neues Werkzeug

1. Ordner `modules/<id>/` mit `package.json` (Skript `build`), `vite.config.ts` mit
   `base: '/<id>/'` und `outDir: '../../dist/modules/<id>'`.
2. Im Modul `connect()` aus `@kaestnerei/module-sdk` aufrufen: Höhe, Meldungen, Speicher.
3. Eintrag in `modules.config.ts`. Mit Recht `storage` legt der Server `m_<id>` beim Start an.
4. Im Dockerfile die `package.json` des Moduls vor `pnpm install` kopieren.

Optional:

- **Unterpfade.** Die Hülle reicht alles nach `/werkzeug/<id>` als `k.path` ins Modul.
  Das Modul meldet Wechsel mit `k.setPath()`, die Hülle ersetzt dann die Adresse ohne
  neuen Verlaufseintrag; Wechsel aus der Hülle kommen über `k.onPath()`.
- **Suche.** Mit `search: true` im Steckbrief schreibt das Modul beim Bau
  `dist/modulsuche/<id>.json` (Form `ModulFund[]`, siehe `shared/types.ts`). Der Ordner
  liegt außerhalb von `dist/modules`, weil der Modul-Ursprung ohne Anmeldung ausliefert. Die Suche der
  Hülle zeigt Treffer daraus und springt über den Pfad ins Modul.

## Lokal

```
cp .env.example .env        # Postgres-URL eintragen
pnpm install
pnpm build && pnpm start    # http://localhost:3000, Module auf http://127.0.0.1:3000
pnpm dev                    # Vite auf :5173 mit Server auf :3000
pnpm check && pnpm test     # Typen, Unit-Tests
pnpm e2e                    # Browser-Durchlauf gegen laufenden Server (Playwright)
```

## Betrieb

Coolify-Projekt „Kästnerei“ mit der Anwendung `kaestnerei` (Dockerfile) und der
Datenbank `kaestnerei-postgres`. Umgebung:

| Variable | Inhalt |
|---|---|
| `DATABASE_URL` | interne URL der Coolify-Datenbank |
| `APP_ORIGIN` | `https://kaestnerei.mikekaestner.de` |
| `MODULE_ORIGIN` | `https://m.kaestnerei.mikekaestner.de` |
| `SESSION_SECRET` | Zufall, 48 Zeichen |
| `SETUP_CODE` | Einrichtungscode für Passkeys, steht in 1Password |
| `COOLIFY_URL`, `COOLIFY_TOKEN` | optional, Kachel „Dienste“ (Lese-Token) |
| `ICLOUD_CAL_USER`, `ICLOUD_CAL_PASS` | optional, Termine aus iCloud (app-spezifisches Passwort) |
| `GITHUB_TOKEN` | optional, Kachel „Offene Pull Requests“ (nur Lesen) |

Volume `/data` für Medien und Favicons. DNS bei All-Inkl: `kaestnerei` und
`*.kaestnerei` als A-Eintrag auf `31.97.217.227` und AAAA auf `2a02:4780:41:6f49::1`.

Ein Passkey gilt nur für die Domain, auf der er angelegt wurde. Nach einem Wechsel der
Domain einmal mit dem `SETUP_CODE` neu anlegen.
