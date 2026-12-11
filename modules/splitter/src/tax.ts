/** Einkommensteuer nach § 32a EStG, Tarif ab 2026. */
export function tariffRaw(x: number) {
  if (x <= 12348) return 0;
  if (x <= 17799) { const y = (x - 12348) / 10000; return (914.51 * y + 1400) * y; }
  if (x <= 69878) { const z = (x - 17799) / 10000; return (173.10 * z + 2397) * z + 1034.87; }
  if (x <= 277825) return 0.42 * x - 11135.63;
  return 0.45 * x - 19470.38;
}
export function incomeTax(zve: number, joint: boolean) {
  if (zve <= 0) return 0;
  return joint ? 2 * Math.floor(tariffRaw(Math.floor(zve / 2))) : Math.floor(tariffRaw(Math.floor(zve)));
}
function incomeTaxSmooth(zve: number, joint: boolean) {
  if (zve <= 0) return 0;
  return joint ? 2 * tariffRaw(zve / 2) : tariffRaw(zve);
}
export function soli(est: number, joint: boolean) {
  const limit = joint ? 40700 : 20350;
  if (est <= limit) return 0;
  return Math.min(est * 0.055, (est - limit) * 0.119);
}
export function totalTax(est: number, joint: boolean, churchRate: number) {
  return est + soli(est, joint) + (est * churchRate) / 100;
}
export function marginalRate(zve: number, joint: boolean, churchRate: number) {
  const a = totalTax(incomeTaxSmooth(zve, joint), joint, churchRate);
  const b = totalTax(incomeTaxSmooth(zve + 1000, joint), joint, churchRate);
  return (b - a) / 1000;
}

/** Liest deutsche und englische Zahlenschreibweisen. null = leer, NaN = unlesbar. */
export function parseNum(str: string): number | null {
  let s = String(str).replace(/[\s €%]/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
  return parseFloat(s);
}

export type Split = { free: number; tax: number; ksk: number; vat: number; netto: number };

export function split(brutto: number, vatRate: number, taxRate: number, kskRate: number): Split {
  const netto = brutto / (1 + vatRate);
  const tax = netto * taxRate, ksk = netto * kskRate;
  return { netto, vat: brutto - netto, tax, ksk, free: netto - tax - ksk };
}
