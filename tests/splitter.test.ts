import { describe, expect, it } from 'vitest';
import { incomeTax, parseNum, split } from '../modules/splitter/src/tax.ts';

describe('Splitter', () => {
  it('rechnet den Tarif 2026', () => {
    expect(incomeTax(12348, false)).toBe(0);
    expect(incomeTax(60000, false)).toBeGreaterThan(14000);
    expect(incomeTax(120000, true)).toBe(2 * incomeTax(60000, false));
  });
  it('liest deutsche Zahlen', () => {
    expect(parseNum('2.380,00')).toBe(2380);
    expect(parseNum('60.000')).toBe(60000);
    expect(parseNum('1190')).toBe(1190);
    expect(parseNum('')).toBeNull();
    expect(Number.isNaN(parseNum('abc'))).toBe(true);
  });
  it('teilt brutto auf', () => {
    const s = split(1190, 0.19, 0.3, 0.1);
    expect(s.netto).toBeCloseTo(1000);
    expect(s.vat).toBeCloseTo(190);
    expect(s.free).toBeCloseTo(600);
  });
});
