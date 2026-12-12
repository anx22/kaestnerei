/**
 * Kleine Bewegungen der Bedienelemente. Der Endzustand steht immer schon im Dokument;
 * bei reduzierter Bewegung oder in älteren Browsern entfällt die Bewegung ersatzlos.
 */
export const ruhig = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Lässt die Markierung eines Umschalters oder der Reiter von der alten Stelle zum neuen
 * Element gleiten. Die Markierung ist das `::before` des neuen Elements.
 */
export function gleite(von: DOMRect, zu: HTMLElement) {
  if (ruhig() || typeof zu.animate !== 'function') return;
  const r = zu.getBoundingClientRect();
  if (!r.width || !von.width || (Math.abs(von.left - r.left) < 1 && Math.abs(von.top - r.top) < 1)) return;
  const start = `translate(${von.left - r.left}px, ${von.top - r.top}px) scale(${von.width / r.width}, ${von.height / r.height})`;
  try {
    zu.animate([{ transform: start }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.22, 1, .36, 1)', pseudoElement: '::before' });
  } catch { /* ohne Gleiten */ }
}

/** Spielt eine CSS-Animation erneut ab, die an einer Klasse hängt. */
export function spiele(el: HTMLElement, klasse: string, dauer = 400) {
  el.classList.remove(klasse);
  void el.offsetWidth;
  el.classList.add(klasse);
  setTimeout(() => el.classList.remove(klasse), dauer);
}
