import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse,
  type AuthenticatorTransport,
} from '@simplewebauthn/server';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { and, eq, gt, lt } from 'drizzle-orm';
import { Hono, type Context, type MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import { credentials, sessions } from './db/schema.ts';
import type { AppDeps } from './deps.ts';

/**
 * Anmeldung nur per Passkey, für genau eine Person. Registrieren darf nur, wer den
 * SETUP_CODE aus 1Password kennt. Ein Passkey lässt sich nicht abfischen, und ohne
 * Konten und Rollen gibt es nichts, was falsch berechtigt sein könnte.
 */

const COOKIE = 'kae_session';
const SESSION_DAYS = 30;
const CHALLENGE_TTL_MS = 5 * 60_000;

const hash = (v: string) => createHash('sha256').update(v).digest('hex');

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Kurzlebige Challenges im Speicher. Ein einzelner Prozess, eine Person: das genügt. */
class Challenges {
  private map = new Map<string, { value: string; exp: number }>();
  put(value: string) {
    const id = randomBytes(16).toString('base64url');
    this.map.set(id, { value, exp: Date.now() + CHALLENGE_TTL_MS });
    for (const [k, v] of this.map) if (v.exp < Date.now()) this.map.delete(k);
    return id;
  }
  take(id: string | undefined) {
    if (!id) return undefined;
    const hit = this.map.get(id);
    this.map.delete(id);
    return hit && hit.exp > Date.now() ? hit.value : undefined;
  }
}

/** Bremst das Raten des Einrichtungscodes: fünf Versuche je Viertelstunde. */
class Throttle {
  private hits: number[] = [];
  allow() {
    const now = Date.now();
    this.hits = this.hits.filter((t) => now - t < 15 * 60_000);
    if (this.hits.length >= 5) return false;
    this.hits.push(now);
    return true;
  }
}

export function authRoutes(deps: AppDeps) {
  const { db, env } = deps;
  const app = new Hono();
  const challenges = new Challenges();
  const throttle = new Throttle();
  const rpID = new URL(env.APP_ORIGIN).hostname;
  const origin = new URL(env.APP_ORIGIN).origin;
  const secure = origin.startsWith('https:');

  async function startSession(c: Context) {
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 864e5);
    await db.insert(sessions).values({ id: hash(token), expiresAt, userAgent: c.req.header('user-agent')?.slice(0, 200) });
    await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
    // Ohne Domain-Attribut gilt das Cookie nur für den Host der Hülle, nicht für den Modul-Host.
    setCookie(c, COOKIE, token, { httpOnly: true, secure, sameSite: 'Lax', path: '/', expires: expiresAt });
  }

  app.get('/status', async (c) => {
    const any = await db.select({ id: credentials.id }).from(credentials).limit(1);
    return c.json({ authenticated: await isAuthenticated(deps, c), hasCredential: any.length > 0, setupEnabled: Boolean(env.SETUP_CODE) });
  });

  app.post('/register/options', async (c) => {
    const body = z.object({ code: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!env.SETUP_CODE) return c.json({ error: 'Registrierung ist abgeschaltet. SETUP_CODE in der Umgebung setzen.' }, 403);
    if (!throttle.allow()) return c.json({ error: 'Zu viele Versuche. In einer Viertelstunde erneut probieren.' }, 429);
    if (!body.success || !safeEqual(body.data.code.trim(), env.SETUP_CODE)) return c.json({ error: 'Der Einrichtungscode stimmt nicht.' }, 403);
    const existing = await db.select({ id: credentials.id, transports: credentials.transports }).from(credentials);
    const options = await generateRegistrationOptions({
      rpName: 'Kästnerei',
      rpID,
      userName: 'mike',
      userDisplayName: 'Mike Kästner',
      userID: new TextEncoder().encode('kaestnerei-owner'),
      attestationType: 'none',
      excludeCredentials: existing.map((e) => ({ id: e.id, transports: e.transports as AuthenticatorTransport[] })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
    });
    return c.json({ options, ticket: challenges.put(options.challenge) });
  });

  app.post('/register/verify', async (c) => {
    const body = z.object({ ticket: z.string(), response: z.any(), name: z.string().max(60).optional() }).safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'Ungültige Anfrage.' }, 400);
    const expectedChallenge = challenges.take(body.data.ticket);
    if (!expectedChallenge) return c.json({ error: 'Die Anfrage ist abgelaufen. Bitte erneut versuchen.' }, 400);
    try {
      const v = await verifyRegistrationResponse({ response: body.data.response, expectedChallenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: false });
      if (!v.verified) return c.json({ error: 'Passkey wurde nicht bestätigt.' }, 400);
      const cred = v.registrationInfo.credential;
      await db.insert(credentials).values({
        id: cred.id, publicKey: cred.publicKey, counter: cred.counter,
        transports: cred.transports ?? [], name: body.data.name?.trim() || 'Passkey',
      });
      await startSession(c);
      return c.json({ ok: true });
    } catch (e) {
      return c.json({ error: (e as Error).message }, 400);
    }
  });

  app.post('/login/options', async (c) => {
    const options = await generateAuthenticationOptions({ rpID, userVerification: 'preferred' });
    return c.json({ options, ticket: challenges.put(options.challenge) });
  });

  app.post('/login/verify', async (c) => {
    const body = z.object({ ticket: z.string(), response: z.object({ id: z.string() }).passthrough() }).safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'Ungültige Anfrage.' }, 400);
    const expectedChallenge = challenges.take(body.data.ticket);
    if (!expectedChallenge) return c.json({ error: 'Die Anfrage ist abgelaufen. Bitte erneut versuchen.' }, 400);
    const [cred] = await db.select().from(credentials).where(eq(credentials.id, body.data.response.id));
    if (!cred) return c.json({ error: 'Dieser Passkey ist hier nicht bekannt.' }, 400);
    try {
      const v = await verifyAuthenticationResponse({
        response: body.data.response as never, expectedChallenge, expectedOrigin: origin, expectedRPID: rpID,
        credential: { id: cred.id, publicKey: cred.publicKey as Uint8Array<ArrayBuffer>, counter: cred.counter, transports: cred.transports as AuthenticatorTransport[] },
        requireUserVerification: false,
      });
      if (!v.verified) return c.json({ error: 'Anmeldung nicht bestätigt.' }, 400);
      await db.update(credentials).set({ counter: v.authenticationInfo.newCounter, lastUsedAt: new Date() }).where(eq(credentials.id, cred.id));
      await startSession(c);
      return c.json({ ok: true });
    } catch (e) {
      return c.json({ error: (e as Error).message }, 400);
    }
  });

  app.post('/logout', async (c) => {
    const token = getCookie(c, COOKIE);
    if (token) await db.delete(sessions).where(eq(sessions.id, hash(token)));
    deleteCookie(c, COOKIE, { path: '/' });
    return c.json({ ok: true });
  });

  return app;
}

export async function isAuthenticated({ db }: AppDeps, c: Context) {
  const token = getCookie(c, COOKIE);
  if (!token) return false;
  const [row] = await db.select({ id: sessions.id }).from(sessions)
    .where(and(eq(sessions.id, hash(token)), gt(sessions.expiresAt, new Date())));
  return Boolean(row);
}

export function requireSession(deps: AppDeps): MiddlewareHandler {
  return async (c, next) => {
    if (!(await isAuthenticated(deps, c))) return c.json({ error: 'Nicht angemeldet.' }, 401);
    await next();
  };
}
