import { Link } from 'wouter';

export function NotFound({ text = 'Diese Seite gibt es nicht.' }: { text?: string }) {
  return (
    <div className="view">
      <div className="empty">
        <h2>Nicht gefunden</h2>
        <p className="sec">{text}</p>
        <Link className="btn p" href="/">Zum Start</Link>
      </div>
    </div>
  );
}
