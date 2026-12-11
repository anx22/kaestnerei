import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Route, Switch } from 'wouter';
import { api } from './api.ts';
import { Layout } from './components/Layout.tsx';
import { Toasts } from './components/Toasts.tsx';
import { StoreProvider } from './store.tsx';
import { NotFound } from './views/NotFound.tsx';
import { Sammlung } from './views/Sammlung.tsx';
import { Start } from './views/Start.tsx';
import { Werkzeug } from './views/Werkzeug.tsx';
import { Zugaenge } from './views/Zugaenge.tsx';

const Login = lazy(() => import('./views/Login.tsx').then((m) => ({ default: m.Login })));

type Status = { authenticated: boolean; hasCredential: boolean; setupEnabled: boolean };

export function App() {
  const [status, setStatus] = useState<Status | null>(null);
  const check = useCallback(() => api<Status>('/auth/status').then(setStatus).catch(() => setStatus({ authenticated: false, hasCredential: true, setupEnabled: false })), []);

  useEffect(() => {
    void check();
    const off = () => setStatus((s) => (s ? { ...s, authenticated: false } : s));
    window.addEventListener('kae:unauthorized', off);
    return () => window.removeEventListener('kae:unauthorized', off);
  }, [check]);

  if (!status) return null;
  if (!status.authenticated) {
    return <Suspense fallback={null}><Login status={status} onDone={() => void check()} /></Suspense>;
  }
  return (
    <StoreProvider>
      <Layout>
        <Switch>
          <Route path="/"><Start /></Route>
          <Route path="/zugaenge"><Zugaenge /></Route>
          <Route path="/sammlung/:id">{(p) => <Sammlung id={p.id} />}</Route>
          <Route path="/werkzeug/:id">{(p) => <Werkzeug id={p.id} />}</Route>
          <Route><NotFound /></Route>
        </Switch>
      </Layout>
      <Toasts />
    </StoreProvider>
  );
}
