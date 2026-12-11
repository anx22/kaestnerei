import { and, asc, count, desc, eq, isNotNull, isNull, lt, or, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { findModule } from '../../modules.config.ts';
import { COLL_ICONS, normUrl, type Bootstrap } from '../../shared/types.ts';
import { items, recent, sammlungen, tagOrder, zugaenge } from '../db/schema.ts';
import type { AppDeps } from '../deps.ts';
import { MAX_UPLOAD_BYTES } from '../storage.ts';

const uuid = z.uuid();
const text = (max: number) => z.string().trim().min(1).max(max);
const zugangIn = z.object({ name: text(80), url: z.string().max(2000), tag: text(40), pinned: z.boolean().optional() });

async function json<T>(req: { json(): Promise<unknown> }, schema: z.ZodType<T>) {
  const parsed = schema.safeParse(await req.json().catch(() => undefined));
  return parsed.success ? { ok: true as const, data: parsed.data } : { ok: false as const, error: parsed.error.issues[0]?.message ?? 'Ungültige Eingabe' };
}

export function dataRoutes(deps: AppDeps) {
  const { db, storage, env } = deps;
  const app = new Hono();

  const ensureTag = async (name: string) => {
    await db.insert(tagOrder).values({ name, position: sql`(select coalesce(max(position), 0) + 1 from core.tag_order)` }).onConflictDoNothing();
  };

  const liveSammlung = async (sid: string) =>
    (await db.select({ id: sammlungen.id }).from(sammlungen).where(and(eq(sammlungen.id, sid), isNull(sammlungen.deletedAt)))).length > 0;

  app.get('/bootstrap', async (c) => {
    const [z, tags, colls, rec] = await Promise.all([
      db.select({ id: zugaenge.id, name: zugaenge.name, url: zugaenge.url, tag: zugaenge.tag, pinned: zugaenge.pinned })
        .from(zugaenge).where(isNull(zugaenge.deletedAt)).orderBy(asc(zugaenge.name)),
      db.select({ name: tagOrder.name }).from(tagOrder).orderBy(asc(tagOrder.position)),
      db.select({ id: sammlungen.id, name: sammlungen.name, icon: sammlungen.icon, count: count(items.id) })
        .from(sammlungen)
        .leftJoin(items, and(eq(items.sammlungId, sammlungen.id), isNull(items.deletedAt)))
        .where(isNull(sammlungen.deletedAt))
        .groupBy(sammlungen.id).orderBy(asc(sammlungen.position), asc(sammlungen.createdAt)),
      db.select().from(recent).orderBy(desc(recent.at)).limit(12),
    ]);
    const used = new Set(z.map((x) => x.tag));
    const body: Bootstrap = {
      zugaenge: z,
      tags: tags.map((t) => t.name).filter((t) => used.has(t)),
      sammlungen: colls.map((s) => ({ ...s, count: Number(s.count) })),
      recent: rec.map((r) => ({ kind: r.kind, refId: r.refId, at: r.at.toISOString() })),
      moduleOrigin: new URL(env.MODULE_ORIGIN).origin,
    };
    return c.json(body);
  });

  // ---------- Zugänge ----------
  app.post('/zugaenge', async (c) => {
    const b = await json(c.req, zugangIn.extend({ id: uuid.optional() }));
    if (!b.ok) return c.json({ error: b.error }, 400);
    const url = normUrl(b.data.url);
    if (!url) return c.json({ error: 'Bitte eine Webadresse eintragen, etwa elster.de.' }, 400);
    await ensureTag(b.data.tag);
    const [row] = await db.insert(zugaenge).values({ ...b.data, url, pinned: b.data.pinned ?? false })
      .onConflictDoUpdate({ target: zugaenge.id, set: { deletedAt: null, name: b.data.name, url, tag: b.data.tag, pinned: b.data.pinned ?? false } })
      .returning({ id: zugaenge.id, name: zugaenge.name, url: zugaenge.url, tag: zugaenge.tag, pinned: zugaenge.pinned });
    return c.json(row, 201);
  });

  app.patch('/zugaenge/:id', async (c) => {
    const id = uuid.safeParse(c.req.param('id'));
    const b = await json(c.req, zugangIn.partial());
    if (!id.success || !b.ok) return c.json({ error: b.ok ? 'Unbekannte ID' : b.error }, 400);
    const patch = { ...b.data };
    if (patch.url !== undefined) {
      const url = normUrl(patch.url);
      if (!url) return c.json({ error: 'Bitte eine Webadresse eintragen, etwa elster.de.' }, 400);
      patch.url = url;
    }
    if (!Object.keys(patch).length) return c.json({ error: 'Nichts zu ändern.' }, 400);
    if (patch.tag) await ensureTag(patch.tag);
    const [row] = await db.update(zugaenge).set(patch).where(and(eq(zugaenge.id, id.data), isNull(zugaenge.deletedAt)))
      .returning({ id: zugaenge.id, name: zugaenge.name, url: zugaenge.url, tag: zugaenge.tag, pinned: zugaenge.pinned });
    return row ? c.json(row) : c.json({ error: 'Nicht gefunden' }, 404);
  });

  app.delete('/zugaenge/:id', async (c) => {
    const id = uuid.safeParse(c.req.param('id'));
    if (!id.success) return c.json({ error: 'Unbekannte ID' }, 400);
    await db.update(zugaenge).set({ deletedAt: new Date() }).where(eq(zugaenge.id, id.data));
    return c.json({ ok: true });
  });

  app.post('/zugaenge/:id/restore', async (c) => {
    const id = uuid.safeParse(c.req.param('id'));
    if (!id.success) return c.json({ error: 'Unbekannte ID' }, 400);
    await db.update(zugaenge).set({ deletedAt: null }).where(eq(zugaenge.id, id.data));
    return c.json({ ok: true });
  });

  // ---------- Sammlungen ----------
  const sammlungIn = z.object({ name: text(60), icon: z.enum(COLL_ICONS) });

  app.post('/sammlungen', async (c) => {
    const b = await json(c.req, sammlungIn);
    if (!b.ok) return c.json({ error: b.error }, 400);
    const [row] = await db.insert(sammlungen).values({ ...b.data, position: sql`(select coalesce(max(position), 0) + 1 from core.sammlungen)` })
      .returning({ id: sammlungen.id, name: sammlungen.name, icon: sammlungen.icon });
    return c.json({ ...row, count: 0 }, 201);
  });

  app.patch('/sammlungen/:id', async (c) => {
    const id = uuid.safeParse(c.req.param('id'));
    const b = await json(c.req, sammlungIn.partial());
    if (!id.success || !b.ok) return c.json({ error: b.ok ? 'Unbekannte ID' : b.error }, 400);
    if (!Object.keys(b.data).length) return c.json({ error: 'Nichts zu ändern.' }, 400);
    const [row] = await db.update(sammlungen).set(b.data).where(and(eq(sammlungen.id, id.data), isNull(sammlungen.deletedAt)))
      .returning({ id: sammlungen.id, name: sammlungen.name, icon: sammlungen.icon });
    return row ? c.json(row) : c.json({ error: 'Nicht gefunden' }, 404);
  });

  app.delete('/sammlungen/:id', async (c) => {
    const id = uuid.safeParse(c.req.param('id'));
    if (!id.success) return c.json({ error: 'Unbekannte ID' }, 400);
    await db.update(sammlungen).set({ deletedAt: new Date() }).where(eq(sammlungen.id, id.data));
    await db.delete(recent).where(and(eq(recent.kind, 'coll'), eq(recent.refId, id.data)));
    return c.json({ ok: true });
  });

  app.post('/sammlungen/:id/restore', async (c) => {
    const id = uuid.safeParse(c.req.param('id'));
    if (!id.success) return c.json({ error: 'Unbekannte ID' }, 400);
    await db.update(sammlungen).set({ deletedAt: null }).where(eq(sammlungen.id, id.data));
    return c.json({ ok: true });
  });

  app.get('/sammlungen/:id/items', async (c) => {
    const id = uuid.safeParse(c.req.param('id'));
    if (!id.success) return c.json({ error: 'Unbekannte ID' }, 400);
    const [s] = await db.select({ id: sammlungen.id }).from(sammlungen).where(and(eq(sammlungen.id, id.data), isNull(sammlungen.deletedAt)));
    if (!s) return c.json({ error: 'Nicht gefunden' }, 404);
    const rows = await db.select().from(items).where(and(eq(items.sammlungId, id.data), isNull(items.deletedAt))).orderBy(desc(items.createdAt));
    return c.json(rows.map(({ sammlungId: _s, deletedAt: _d, ...r }) => ({ ...r, createdAt: r.createdAt.toISOString() })));
  });

  const itemIn = z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('note'), title: z.string().trim().max(120), text: z.string().max(20_000) }),
    z.object({ kind: z.literal('link'), title: z.string().trim().max(120), url: z.string().max(2000) }),
  ]);

  app.post('/sammlungen/:id/items', async (c) => {
    const id = uuid.safeParse(c.req.param('id'));
    const b = await json(c.req, itemIn);
    if (!id.success || !b.ok) return c.json({ error: b.ok ? 'Unbekannte ID' : b.error }, 400);
    if (!(await liveSammlung(id.data))) return c.json({ error: 'Diese Sammlung gibt es nicht mehr.' }, 404);
    let url: string | null = null;
    if (b.data.kind === 'link') {
      url = normUrl(b.data.url);
      if (!url) return c.json({ error: 'Bitte eine Webadresse eintragen.' }, 400);
    }
    if (b.data.kind === 'note' && !b.data.text.trim() && !b.data.title) return c.json({ error: 'Die Notiz ist leer.' }, 400);
    const [row] = await db.insert(items).values({
      sammlungId: id.data, kind: b.data.kind, title: b.data.title || (url ? new URL(url).hostname.replace(/^www\./, '') : ''),
      text: b.data.kind === 'note' ? b.data.text : null, url,
    }).returning();
    return c.json(strip(row!), 201);
  });

  app.post('/sammlungen/:id/upload', async (c) => {
    const id = uuid.safeParse(c.req.param('id'));
    if (!id.success) return c.json({ error: 'Unbekannte ID' }, 400);
    if (!(await liveSammlung(id.data))) return c.json({ error: 'Diese Sammlung gibt es nicht mehr.' }, 404);
    const form = await c.req.formData().catch(() => null);
    const file = form?.get('file');
    if (!(file instanceof File)) return c.json({ error: 'Keine Datei erhalten.' }, 400);
    if (file.size > MAX_UPLOAD_BYTES) return c.json({ error: 'Die Datei ist größer als 40 MB.' }, 413);
    let img;
    try {
      img = await storage.putImage(Buffer.from(await file.arrayBuffer()));
    } catch (e) {
      return c.json({ error: (e as Error).message.startsWith('Dieses Format') ? (e as Error).message : 'Das Bild ließ sich nicht lesen.' }, 415);
    }
    const title = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 120);
    try {
      const [row] = await db.insert(items).values({ sammlungId: id.data, kind: 'image', title, mediaKey: img.key, width: img.width, height: img.height, tint: img.tint }).returning();
      return c.json(strip(row!), 201);
    } catch {
      // Ohne Datenbankzeile keine verwaisten Dateien.
      await storage.remove(img.key);
      return c.json({ error: 'Diese Sammlung gibt es nicht mehr.' }, 404);
    }
  });

  app.patch('/items/:id', async (c) => {
    const id = uuid.safeParse(c.req.param('id'));
    const b = await json(c.req, z.object({ title: z.string().trim().max(120), text: z.string().max(20_000), url: z.string().max(2000) }).partial());
    if (!id.success || !b.ok) return c.json({ error: b.ok ? 'Unbekannte ID' : b.error }, 400);
    const patch: Record<string, string> = {};
    if (b.data.title !== undefined) patch.title = b.data.title;
    if (b.data.text !== undefined) patch.text = b.data.text;
    if (b.data.url !== undefined) {
      const url = normUrl(b.data.url);
      if (!url) return c.json({ error: 'Bitte eine Webadresse eintragen.' }, 400);
      patch.url = url;
    }
    if (!Object.keys(patch).length) return c.json({ error: 'Nichts zu ändern.' }, 400);
    const [row] = await db.update(items).set(patch).where(and(eq(items.id, id.data), isNull(items.deletedAt))).returning();
    return row ? c.json(strip(row)) : c.json({ error: 'Nicht gefunden' }, 404);
  });

  app.delete('/items/:id', async (c) => {
    const id = uuid.safeParse(c.req.param('id'));
    if (!id.success) return c.json({ error: 'Unbekannte ID' }, 400);
    await db.update(items).set({ deletedAt: new Date() }).where(eq(items.id, id.data));
    return c.json({ ok: true });
  });

  app.post('/items/:id/restore', async (c) => {
    const id = uuid.safeParse(c.req.param('id'));
    if (!id.success) return c.json({ error: 'Unbekannte ID' }, 400);
    await db.update(items).set({ deletedAt: null }).where(eq(items.id, id.data));
    return c.json({ ok: true });
  });

  // ---------- Suche in Einträgen ----------
  app.get('/search', async (c) => {
    const q = (c.req.query('q') ?? '').trim().slice(0, 80);
    if (q.length < 2) return c.json([]);
    const like = `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
    const rows = await db.select({ id: items.id, title: items.title, kind: items.kind, sammlungId: items.sammlungId, sammlung: sammlungen.name })
      .from(items).innerJoin(sammlungen, eq(items.sammlungId, sammlungen.id))
      .where(and(isNull(items.deletedAt), isNull(sammlungen.deletedAt),
        sql`(${items.title} ilike ${like} or ${items.text} ilike ${like} or ${items.url} ilike ${like})`))
      .orderBy(desc(items.createdAt)).limit(8);
    return c.json(rows);
  });

  // ---------- Zuletzt benutzt ----------
  app.post('/recent', async (c) => {
    const b = await json(c.req, z.object({ kind: z.enum(['tool', 'coll', 'zugang']), refId: z.string().max(64) }));
    if (!b.ok) return c.json({ error: b.error }, 400);
    if (b.data.kind === 'tool' && !findModule(b.data.refId)) return c.json({ error: 'Unbekanntes Werkzeug' }, 400);
    await db.insert(recent).values(b.data).onConflictDoUpdate({ target: [recent.kind, recent.refId], set: { at: new Date() } });
    return c.json({ ok: true });
  });

  return app;
}

function strip(row: typeof items.$inferSelect) {
  const { sammlungId: _s, deletedAt: _d, ...r } = row;
  return { ...r, createdAt: r.createdAt.toISOString() };
}

/** Endgültig löschen, was seit einem Tag im Papierkorb liegt. Läuft beim Start und stündlich. */
export async function purge({ db, storage }: AppDeps) {
  const cutoff = new Date(Date.now() - 864e5);
  const doomed = await db.select({ key: items.mediaKey }).from(items)
    .leftJoin(sammlungen, eq(items.sammlungId, sammlungen.id))
    .where(and(isNotNull(items.mediaKey), or(lt(items.deletedAt, cutoff), lt(sammlungen.deletedAt, cutoff))));
  // Erst die Zeilen, dann die Dateien: bricht etwas ab, bleibt höchstens eine Datei zu viel liegen, nie ein Eintrag ohne Bild.
  await db.delete(items).where(lt(items.deletedAt, cutoff));
  await db.delete(sammlungen).where(lt(sammlungen.deletedAt, cutoff));
  await db.delete(zugaenge).where(lt(zugaenge.deletedAt, cutoff));
  for (const d of doomed) if (d.key) await storage.remove(d.key);
}
