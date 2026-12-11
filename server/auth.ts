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
 * Anmeldung nur per Passkey, für genau eine Person. Einen Passkey anlegen darf, wer
 * angemeldet ist oder den SETUP_CODE aus 1Password kennt. Ein Passkey lässt sich nicht abfischen, und ohne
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

type Kind = 'reg' | 'login';
const MAX_CHALLENGES = 500;

/**
 * Kurzlebige Challenges im Speicher, jede mit ihrem Zweck. Ein Ticket aus der
 * Anmeldung taugt dadurch nicht zum Registrieren. Die Obergrenze hält eine Flut
 * offener Anmeldeversuche vom Speicher fern.
 */
class Challenges {
  private map = new Map<string, { value: string; kind: Kind; exp: number }>();
  constructor() { setInterval(() => this.sweep(), 60_000).unref(); }
  private sweep() { const now = Date.now(); for (const [k, v] of this.map) if (v.exp < now) this.map.delete(k); }
  put(value: string, kind: Kind) {
    if (this.map.size >= MAX_CHALLENGES) this.sweep();
    if (this.map.size >= MAX_CHALLENGES) this.map.delete(this.map.keys().next().value!);
    const id = randomBytes(16).toString('base64url');
    this.map.set(id, { value, kind, exp: Date.now() + CHALLENGE_TTL_MS });
    return id;
  }
  take(id: string | undefined, kind: Kind) {
    if (!id) return undefined;
    const hit = this.map.get(id);
    this.map.delete(id);
    return hit && hit.kind === kind && hit.exp > Date.now() ? hit.value : undefined;
  }
}

/**
 * Bremst das Raten des Einrichtungscodes. Gezählt werden nur Fehlversuche, je IP
 * fünf pro Viertelstunde und insgesamt dreißig, damit ein Fremder den Besitzer
 * nicht aussperrt und verteiltes Raten trotzdem gedeckelt bleibt.
 */
class Throttle {
  private perIp = new Map<string, number[]>();
  private all: number[] = [];
  private recent(list: number[]) { const now = Date.now(); return list.filter((t) => now - t < 15 * 60_000); }
  blocked(ip: string) {
    this.all = this.recent(this.all);
    const mine = this.recent(this.perIp.get(ip) ?? []);
    this.perIp.set(ip, mine);
    return mine.length >= 5 || this.all.length >= 30;
  }
  fail(ip: string) {
    const now = Date.now();
    this.all.push(now);
    this.perIp.set(ip, [...(this.perIp.get(ip) ?? []), now]);
    if (this.perIp.size > 1000) this.perIp.clear();
  }
}

/** Hinter Coolifys Proxy steht die echte Adresse im ersten Eintrag von X-Forwarded-For. */
export const clientIp = (c: Context) =>
  c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || c.req.header('x-real-ip') || 'lokal';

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

  /**
   * Einen Passkey anlegen darf, wer angemeldet ist, oder wer den SETUP_CODE kennt.
   * Ohne gesetzten Code gibt es den zweiten Weg nicht.
   */
  app.post('/register/options', async (c) => {
    if (!(await isAuthenticated(deps, c))) {
      if (!env.SETUP_CODE) return c.json({ error: 'Die Einrichtung ist abgeschaltet. Dafür muss SETUP_CODE in Coolify gesetzt sein.' }, 403);
      const ip = clientIp(c);
      if (throttle.blocked(ip)) return c.json({ error: 'Zu viele Fehlversuche. In einer Viertelstunde erneut probieren.' }, 429);
      const body = z.object({ code: z.string() }).safeParse(await c.req.json().catch(() => null));
      if (!body.success || !safeEqual(body.data.code.trim(), env.SETUP_CODE)) {
        throttle.fail(ip);
        return c.json({ error: 'Der Einrichtungscode stimmt nicht.' }, 403);
      }
    }
    const existing = await db.select({ id: credentials.id, transports: credentials.transports }).from(credentials);
    const options = await generateRegistrationOptions({
      rpName: 'Kästnerei',
      rpID,
      userName: 'mike',
      userDisplayName: 'Mike Kästner',
      userID: new TextEncoder().encode('kaestnerei-owner'),
      attestationType: 'none',
      excludeCredentials: existing.map((e) => ({ id: e.id, transports: e.transports as AuthenticatorTransport[] })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    });
    return c.json({ options, ticket: challenges.put(options.challenge, 'reg') });
  });

  app.post('/register/verify', async (c) => {
    const body = z.object({ ticket: z.string(), response: z.any(), name: z.string().max(60).optional() }).safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'Ungültige Anfrage.' }, 400);
    const expectedChallenge = challenges.take(body.data.ticket, 'reg');
    if (!expectedChallenge) return c.json({ error: 'Die Anfrage ist abgelaufen. Bitte erneut versuchen.' }, 400);
    try {
      const v = await verifyRegistrationResponse({ response: body.data.response, expectedChallenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true });
      if (!v.verified) return c.json({ error: 'Passkey wurde nicht bestätigt.' }, 400);
      const cred = v.registrationInfo.credential;
      await db.insert(credentials).values({
        id: cred.id, publicKey: cred.publicKey, counter: cred.counter,
        transports: cred.transports ?? [], name: body.data.name?.trim() || 'Passkey',
      });
      await startSession(c);
      return c.json({ ok: true });
    } catch (e) {
      console.warn('Registrierung abgelehnt:', (e as Error).message);
      return c.json({ error: 'Der Passkey ließ sich nicht prüfen. Bitte erneut versuchen.' }, 400);
    }
  });

  app.post('/login/options', async (c) => {
    const options = await generateAuthenticationOptions({ rpID, userVerification: 'required' });
    return c.json({ options, ticket: challenges.put(options.challenge, 'login') });
  });

  app.post('/login/verify', async (c) => {
    const body = z.object({ ticket: z.string(), response: z.object({ id: z.string() }).passthrough() }).safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'Ungültige Anfrage.' }, 400);
    const expectedChallenge = challenges.take(body.data.ticket, 'login');
    if (!expectedChallenge) return c.json({ error: 'Die Anfrage ist abgelaufen. Bitte erneut versuchen.' }, 400);
    const [cred] = await db.select().from(credentials).where(eq(credentials.id, body.data.response.id));
    if (!cred) return c.json({ error: 'Dieser Passkey ist hier nicht bekannt.' }, 400);
    try {
      const v = await verifyAuthenticationResponse({
        response: body.data.response as never, expectedChallenge, expectedOrigin: origin, expectedRPID: rpID,
        credential: { id: cred.id, publicKey: cred.publicKey as Uint8Array<ArrayBuffer>, counter: cred.counter, transports: cred.transports as AuthenticatorTransport[] },
        requireUserVerification: true,
      });
      if (!v.verified) return c.json({ error: 'Anmeldung nicht bestätigt.' }, 400);
      await db.update(credentials).set({ counter: v.authenticationInfo.newCounter, lastUsedAt: new Date() }).where(eq(credentials.id, cred.id));
      await startSession(c);
      return c.json({ ok: true });
    } catch (e) {
      console.warn('Anmeldung abgelehnt:', (e as Error).message);
      return c.json({ error: 'Die Anmeldung ließ sich nicht prüfen. Bitte erneut versuchen.' }, 400);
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
