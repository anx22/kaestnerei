import { startAuthentication, startRegistration } from '@simplewebauthn/browser';
import { useState } from 'react';
import { api } from '../api.ts';

type Status = { authenticated: boolean; hasCredential: boolean; setupEnabled: boolean };

/** Anmeldung per Passkey. Ein neuer Passkey braucht den Einrichtungscode aus 1Password. */
export function Login({ status, onDone, expired }: { status: Status; onDone(): void; expired?: boolean }) {
  const [mode, setMode] = useState<'login' | 'setup'>(status.hasCredential ? 'login' : 'setup');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const login = async () => {
    setBusy(true); setErr(null);
    try {
      const { options, ticket } = await api<{ options: Parameters<typeof startAuthentication>[0]['optionsJSON']; ticket: string }>('/auth/login/options', { method: 'POST' });
      const response = await startAuthentication({ optionsJSON: options });
      await api('/auth/login/verify', { method: 'POST', json: { ticket, response } });
      onDone();
    } catch (e) {
      const msg = (e as Error).name === 'NotAllowedError'
        ? 'Kein passender Passkey auf diesem Gerät gefunden, oder die Anfrage wurde abgebrochen. Auf einem neuen Gerät zuerst „Neuen Passkey hinzufügen“.'
        : (e as Error).message;
      setErr(msg); setBusy(false);
    }
  };

  const register = async () => {
    setBusy(true); setErr(null);
    try {
      const { options, ticket } = await api<{ options: Parameters<typeof startRegistration>[0]['optionsJSON']; ticket: string }>('/auth/register/options', { method: 'POST', json: { code } });
      const response = await startRegistration({ optionsJSON: options });
      await api('/auth/register/verify', { method: 'POST', json: { ticket, response, name: name || undefined } });
      onDone();
    } catch (e) {
      const name = (e as Error).name;
      const msg = name === 'NotAllowedError' ? 'Abgebrochen. Noch einmal versuchen?'
        : name === 'InvalidStateError' ? 'Auf diesem Gerät liegt schon ein Passkey für die Kästnerei. Einfach damit anmelden.'
        : (e as Error).message;
      setErr(msg); setBusy(false);
    }
  };

  return (
    <main className="login">
      <div className="card">
        <h1 className="mega disp">Kästnerei</h1>
        {mode === 'login' ? (
          <>
            <p className="sec">{expired ? 'Die Sitzung ist abgelaufen. Nach der Anmeldung geht es genau hier weiter; ungesicherte Eingaben bleiben stehen.' : 'Mit deinem Passkey anmelden. 1Password oder das Gerät fragt nach der Bestätigung.'}</p>
            <button className="btn p" type="button" autoFocus disabled={busy} onClick={login}>{busy ? 'Warte auf Passkey …' : 'Mit Passkey anmelden'}</button>
            {status.setupEnabled ? <button className="linkbtn" type="button" onClick={() => { setMode('setup'); setErr(null); }}>Neuen Passkey hinzufügen</button> : null}
          </>
        ) : (
          <form className="dlg" style={{ padding: 0 }} noValidate onSubmit={(e) => { e.preventDefault(); void register(); }}>
            <p className="sec">{status.hasCredential ? 'Weiteren Passkey anlegen.' : 'Ersten Passkey anlegen.'} Den Einrichtungscode findest du in 1Password im Eintrag „Kästnerei“.</p>
            {!status.setupEnabled ? <p className="formerr">Die Einrichtung ist abgeschaltet. Dafür muss SETUP_CODE in Coolify gesetzt sein.</p> : null}
            <div className="fld">
              <label htmlFor="setup-code">Einrichtungscode</label>
              <input id="setup-code" autoFocus autoComplete="one-time-code" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} />
            </div>
            <div className="fld">
              <label htmlFor="pk-name">Name des Passkeys (optional)</label>
              <input id="pk-name" placeholder="1Password" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
            </div>
            <button className="btn p" type="submit" disabled={busy || !code.trim() || !status.setupEnabled}>{busy ? 'Warte auf Passkey …' : 'Passkey anlegen'}</button>
            {status.hasCredential ? <button className="linkbtn" type="button" onClick={() => { setMode('login'); setErr(null); }}>Zurück zur Anmeldung</button> : null}
          </form>
        )}
        {err ? <p className="formerr" role="alert">{err}</p> : null}
      </div>
    </main>
  );
}
