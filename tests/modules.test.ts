import { describe, expect, it } from 'vitest';
import { signModuleToken, verifyModuleToken } from '../server/modules.ts';
import { modules, MODULE_ID } from '../modules.config.ts';

const S = 'x'.repeat(40);

describe('Modul-Token', () => {
  it('gilt nur für sein Modul und nur bis zum Ablauf', () => {
    const { token } = signModuleToken(S, 'splitter', 0);
    expect(verifyModuleToken(S, token, 'splitter', 0)).toBe(true);
    expect(verifyModuleToken(S, token, 'andere', 0)).toBe(false);
    expect(verifyModuleToken(S, token, 'splitter', 16 * 60_000)).toBe(false);
    expect(verifyModuleToken('y'.repeat(40), token, 'splitter', 0)).toBe(false);
    expect(verifyModuleToken(S, token.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')), 'splitter', 0)).toBe(false);
  });
  it('Steckbriefe sind gültig und eindeutig', () => {
    const ids = modules.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const m of modules) expect(m.id).toMatch(MODULE_ID);
  });
});
