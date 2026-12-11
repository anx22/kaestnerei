import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().min(1),
  /** Ursprung der Hülle, z. B. https://kaestnerei.mikekaestner.de */
  APP_ORIGIN: z.url(),
  /** Ursprung der Module, z. B. https://m.kaestnerei.mikekaestner.de. Muss sich von APP_ORIGIN unterscheiden. */
  MODULE_ORIGIN: z.url(),
  /** Ablage für Medien und Favicons. */
  DATA_DIR: z.string().default('./data'),
  /** Schlüssel für Modul-Tokens und Sitzungen, mindestens 32 Zeichen. */
  SESSION_SECRET: z.string().min(32),
  /** Einmalcode, mit dem ein Passkey registriert werden darf. Ohne ihn ist keine Registrierung möglich. */
  SETUP_CODE: z.string().min(12).optional(),
  ICLOUD_CAL_USER: z.string().optional(),
  ICLOUD_CAL_PASS: z.string().optional(),
  COOLIFY_URL: z.url().optional(),
  COOLIFY_TOKEN: z.string().optional(),
  GITHUB_TOKEN: z.string().optional(),
  GITHUB_USER: z.string().default('anx22'),
});

export type Env = z.infer<typeof schema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Umgebung unvollständig:\n${lines.join('\n')}`);
  }
  const env = parsed.data;
  if (new URL(env.APP_ORIGIN).origin === new URL(env.MODULE_ORIGIN).origin) {
    throw new Error('APP_ORIGIN und MODULE_ORIGIN müssen verschiedene Ursprünge sein, sonst entfällt die Trennung der Module.');
  }
  return env;
}
