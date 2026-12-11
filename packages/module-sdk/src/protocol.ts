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
  | { source: typeof FROM_MODULE; type: 'token-request' };

export type ShellMessage =
  | { source: typeof FROM_SHELL; type: 'init'; module: string; token: string; exp: number; apiBase: string }
  | { source: typeof FROM_SHELL; type: 'token'; token: string; exp: number };

export function isModuleMessage(d: unknown): d is ModuleMessage {
  return typeof d === 'object' && d !== null && (d as { source?: unknown }).source === FROM_MODULE && typeof (d as { type?: unknown }).type === 'string';
}
export function isShellMessage(d: unknown): d is ShellMessage {
  return typeof d === 'object' && d !== null && (d as { source?: unknown }).source === FROM_SHELL && typeof (d as { type?: unknown }).type === 'string';
}
