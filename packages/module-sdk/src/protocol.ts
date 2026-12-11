/**
 * Nachrichten zwischen Hülle und Modul. Beide Seiten prüfen Ursprung und Absender,
 * alles andere wird verworfen.
 */
export const FROM_MODULE = 'kaestnerei-modul';
export const FROM_SHELL = 'kaestnerei';

export type ModuleMessage =
  | { source: typeof FROM_MODULE; type: 'ready' }
  | { source: typeof FROM_MODULE; type: 'resize'; height: number }
  | { source: typeof FROM_MODULE; type: 'notify'; text: string }
  | { source: typeof FROM_MODULE; type: 'navigate'; to: string }
  | { source: typeof FROM_MODULE; type: 'token-request' }
  /** Unterpfad im Modul hat sich geändert, etwa ein anderer Reiter. Die Hülle ersetzt ihre Adresse ohne Verlaufseintrag. */
  | { source: typeof FROM_MODULE; type: 'path'; path: string };

export type ShellMessage =
  | { source: typeof FROM_SHELL; type: 'init'; module: string; token: string; exp: number; apiBase: string; path?: string }
  | { source: typeof FROM_SHELL; type: 'token'; token: string; exp: number }
  /** Die Adresse der Hülle zeigt auf einen anderen Unterpfad, etwa nach einem Suchtreffer. */
  | { source: typeof FROM_SHELL; type: 'path'; path: string };

/** Unterpfad eines Moduls: beginnt mit `/`, höchstens 500 Zeichen, ohne Ursprung. */
export function isModulePath(p: unknown): p is string {
  if (typeof p !== 'string' || p.length > 500 || !/^\/(?!\/)/.test(p) || /[\s\\#]/.test(p)) return false;
  // Keine Punkt-Segmente, auch nicht kodiert: der Pfad bleibt unter /werkzeug/<id>.
  const weg = p.split('?')[0]!.replace(/%2e/gi, '.');
  return !weg.split('/').some((s) => s === '.' || s === '..');
}

export function isModuleMessage(d: unknown): d is ModuleMessage {
  return typeof d === 'object' && d !== null && (d as { source?: unknown }).source === FROM_MODULE && typeof (d as { type?: unknown }).type === 'string';
}
export function isShellMessage(d: unknown): d is ShellMessage {
  return typeof d === 'object' && d !== null && (d as { source?: unknown }).source === FROM_SHELL && typeof (d as { type?: unknown }).type === 'string';
}
