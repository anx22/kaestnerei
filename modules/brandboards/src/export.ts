import type { Board } from './board.ts';
import { esc } from './bausteine/html.ts';

/**
 * HTML-Export: eine einzelne Datei, die ohne Netz und ohne Kästnerei läuft. Der Bau legt
 * je Board einen eigenen Viewer unter `viewer/<board>/` ab, damit die Datei nur dieses
 * Board enthält. Hier werden Skript und Stil des Viewers in eine Seite gesetzt.
 */
export function exportSeite(board: Board, js: string, css: string) {
  const skript = js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
  const stil = css.replace(/<\/style/gi, '<\\/style');
  return `<!doctype html>\n<html lang="de">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<meta name="robots" content="noindex">\n`
    + `<title>Brandboard ${esc(board.name)}</title>\n<style>${stil}</style>\n</head>\n<body>\n<div id="app"></div>\n<script>${skript}</script>\n</body>\n</html>\n`;
}

export async function exportiere(board: Board) {
  const basis = new URL(`viewer/${board.slug}/`, document.baseURI);
  const [js, css] = await Promise.all(['viewer.js', 'viewer.css'].map(async (d) => {
    const r = await fetch(new URL(d, basis));
    if (!r.ok) throw new Error(`${d}: ${r.status}`);
    return r.text();
  }));
  const blob = new Blob([exportSeite(board, js!, css!)], { type: 'text/html;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Brandboard-${board.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
