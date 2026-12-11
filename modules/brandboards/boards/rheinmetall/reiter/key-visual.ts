import { abschnitt, raster, spalten } from '../../../src/bausteine/layout.ts';
import { fakten, richtigFalsch, skizze } from '../../../src/bausteine/regeln.ts';
import type { Reiter } from '../../../src/board.ts';
import { skizzen } from '../skizzen.ts';

export const keyVisual: Reiter = {
  id: 'key-visual',
  titel: 'Key Visual',
  html: ({ board }) => {
    const sk = skizzen(board.logo), cr = sk.crystal;
    return raster(
      abschnitt('', spalten(
        skizze(sk.ebenen, 'Schemazeichnung. Die echten Assets liefert Rheinmetall, hell und dunkel.', { alt: 'Drei Ebenen übereinander: Basisebene, Tech Layer, Data Crystal' }),
        fakten([
          { marke: '1', titel: 'Basisebene:', text: 'Farbfläche, Produktbild, Landschaft oder Weißraum.' },
          { marke: '2', titel: 'Tech Layer', text: 'deckt das ganze Bild; anschneiden, wiederholen, proportional skalieren, nie drehen oder spiegeln.' },
          { marke: '3', titel: 'Data Crystal', text: 'obenauf, hell oder dunkel. Der pfeilförmige Crystal ist das Hauptmotiv, wenn nur eine Instanz vorkommt; weitere Formen vermeiden Wiederholungen.' },
          { marke: '+', text: 'Einfärben in CI-Blau erlaubt. „Motive Blur“-Hintergründe für Text und Diagramme. Keine Form oder Farbe einer Organisation zuordnen.' },
          { marke: '!', text: 'Mindestens ein Data Crystal pro Medium. Netzwerk allein nur, wenn der Crystal anderswo im Medium steht, oder bei Produktinszenierung und komplexen Inhalten.' },
        ], 'nummern'),
      ), { id: 'ebenen' }),
      abschnitt('', richtigFalsch([
        { richtig: true, bild: cr('translate(10 0) scale(1.5)'), text: 'Groß und im Anschnitt' },
        { richtig: true, bild: cr('translate(22 22) scale(.5)'), text: 'Relativ klein' },
        { richtig: true, bild: `<div style="filter:blur(3px)">${cr('')}</div>`, text: 'Spiel mit Unschärfe' },
        { richtig: true, bild: cr('', 'rgba(0,126,193,.18)'), text: 'Transparent als Wasserzeichen' },
        { richtig: false, bild: cr('rotate(35 40 40)'), text: 'Nicht drehen' },
        { richtig: false, bild: cr('matrix(-1 0 0 1 80 0)'), text: 'Nicht spiegeln' },
        { richtig: false, bild: cr('matrix(1.6 0 0 .6 -24 16)'), text: 'Nicht strecken oder stauchen' },
        { richtig: false, bild: `<div style="display:flex;align-items:center;gap:6px">${cr('translate(10 10) scale(.75)')}<b style="font:900 16px var(--din);color:#3e3d40">FIRMA</b></div>`, text: 'Nicht wie Logo oder Produkt; keine unkenntlichen Größen oder Anschnitte' },
      ]), { id: 'crystal-regeln' }),
    );
  },
};
