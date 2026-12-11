import { Hono } from 'hono';
import { fristen } from '../../shared/fristen.ts';
import type { AppDeps } from '../deps.ts';
import { calendarSource, coolifySource, githubSource } from '../integrations/sources.ts';

/** Alles für den Startbildschirm in einer Antwort. Quellen laufen parallel und dürfen einzeln ausfallen. */
export function startRoutes({ env }: AppDeps) {
  const app = new Hono();
  const calendar = calendarSource(env);
  const coolify = coolifySource(env);
  const github = githubSource(env);

  app.get('/start', async (c) => {
    const today = new Date();
    const [termine, dienste, prs] = await Promise.all([calendar(), coolify(), github()]);
    return c.json({
      fristen: fristen(today, 7),
      naechsteFrist: fristen(new Date(today.getTime() + 7 * 864e5), 400)[0] ?? null,
      termine, dienste, prs,
    });
  });

  return app;
}
