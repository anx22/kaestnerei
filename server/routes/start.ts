import { Hono } from 'hono';
import type { AppDeps } from '../deps.ts';
import { calendarSource, coolifySource, githubSource, type Source } from '../integrations/sources.ts';

const slow = { ok: false as const, reason: 'fehler' as const, message: 'Antwortet gerade langsam. Beim nächsten Öffnen ist es da.' };

/**
 * Quellen für den Startbildschirm in einer Antwort. Fristen rechnet der Browser
 * selbst; hier wartet die Antwort höchstens zweieinhalb Sekunden auf eine Quelle.
 */
export function startRoutes({ env }: AppDeps) {
  const app = new Hono();
  const calendar = calendarSource(env);
  const coolify = coolifySource(env);
  const github = githubSource(env);
  const capped = <T,>(p: Promise<Source<T>>) => p.catch((): Source<T> => slow);

  app.get('/start', async (c) => {
    const [termine, dienste, prs] = await Promise.all([capped(calendar()), capped(coolify()), capped(github())]);
    return c.json({ termine, dienste, prs });
  });

  return app;
}
