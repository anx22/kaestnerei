import { sql } from 'drizzle-orm';
import {
  boolean, customType, index, integer, pgSchema, primaryKey, text, timestamp, uuid,
} from 'drizzle-orm/pg-core';

const bytea = customType<{ data: Uint8Array; driverData: Buffer }>({
  dataType: () => 'bytea',
  toDriver: (v) => Buffer.from(v),
  fromDriver: (v) => new Uint8Array(v),
});

/** Daten der Hülle. Module bekommen eigene Schemas `m_<id>`, siehe server/modules.ts. */
export const core = pgSchema('core');

export const credentials = core.table('credentials', {
  id: text('id').primaryKey(),
  publicKey: bytea('public_key').notNull(),
  counter: integer('counter').notNull().default(0),
  transports: text('transports').array().notNull().default(sql`'{}'`),
  name: text('name').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
});

export const sessions = core.table('sessions', {
  /** SHA-256 des Cookie-Werts, nie der Wert selbst. */
  id: text('id').primaryKey(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  userAgent: text('user_agent'),
});

export const zugaenge = core.table('zugaenge', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  url: text('url').notNull(),
  tag: text('tag').notNull(),
  pinned: boolean('pinned').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

/** Reihenfolge der Gruppen auf der Seite Zugänge. Neue Gruppen kommen ans Ende. */
export const tagOrder = core.table('tag_order', {
  name: text('name').primaryKey(),
  position: integer('position').notNull(),
});

export const sammlungen = core.table('sammlungen', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  icon: text('icon').notNull().default('folder'),
  position: integer('position').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

export const items = core.table('items', {
  id: uuid('id').primaryKey().defaultRandom(),
  sammlungId: uuid('sammlung_id').notNull().references(() => sammlungen.id, { onDelete: 'cascade' }),
  kind: text('kind', { enum: ['image', 'note', 'link'] }).notNull(),
  title: text('title').notNull().default(''),
  text: text('text'),
  url: text('url'),
  mediaKey: text('media_key'),
  width: integer('width'),
  height: integer('height'),
  /** Durchschnittsfarbe als Platzhalter, bis das Bild geladen ist. */
  tint: text('tint'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (t) => [index('items_sammlung_idx').on(t.sammlungId, t.createdAt)]);

export const recent = core.table('recent', {
  kind: text('kind', { enum: ['tool', 'coll', 'zugang'] }).notNull(),
  refId: text('ref_id').notNull(),
  at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.kind, t.refId] })]);

/**
 * Kunden als gemeinsamer Bezugspunkt. Module verweisen nur per ID darauf
 * (geplant: Brandboards). Noch ohne Oberfläche.
 */
export const kunden = core.table('kunden', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
