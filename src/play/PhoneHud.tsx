import { Link } from 'react-router-dom';
import type { Gacha } from '../lib/useGacha';
import type { placeOf } from '../lib/place';
import { num } from '../lib/words';
import type { Ask, Marks, PhoneStage } from '../three/phone';
import { useRef, useState } from 'react';

/** What lies over the scene on a phone: labels beside the coins, the tab of the cabinet, and what to do now. */
export default function PhoneHud({ game, stage, marks, ask, drawer, open, played, found, total, stored, place, onAway }: {
  game: Gacha; stage: React.RefObject<PhoneStage | null>; marks: Marks | null; ask: Ask; drawer: boolean; open: boolean; played: boolean;
  found: number; total: number; stored: number; place: ReturnType<typeof placeOf>; onAway: () => void;
}) {
  const { busy } = game;
  const table = !busy && !open && !drawer;
  const drag = useRef<{ y: number; far: number } | null>(null);
  const [pulling, setPulling] = useState(false);
  const arc = marks && (() => {
    const { top: a, slot: b } = marks, x = Math.max(12, Math.min(a.x, b.x) - 34);
    return `M${a.x - 6} ${a.y - 10} C${x} ${a.y - 30} ${x} ${b.y + 4} ${b.x - 17} ${b.y}`;
  })();
  const tag = (n: 1 | 10, at: { x: number; y: number }) => (
    <button className={`slip s${n}`} style={{ left: at.x, top: at.y }} disabled={!game.can(n)} onClick={() => game.turn(n)}>
      <b>{n === 1 ? '1 turn' : '10 turns'}</b> {num(game.price(n))}
    </button>
  );
  return (
    <>
      {marks && table && !pulling && (
        <>
          {!played && game.can(1) && <svg className="arc" aria-hidden><defs><marker id="tip" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.4" markerHeight="3.4" orient="auto"><path d="M0 0 10 5 0 10Z" /></marker></defs><path d={arc!} markerEnd="url(#tip)" /></svg>}
          {tag(1, marks.stack)}{tag(10, marks.strip)}
        </>
      )}
      {ask === 'one' && (
        <>
          <svg className="twist" viewBox="0 0 300 200" aria-hidden>
            <g className="l"><path d="M34 120C18 84 34 48 72 36" /><path className="tip" d="M62 20 94 31 70 54Z" /></g>
            <g className="r"><path d="M266 80c16 36 0 72-38 84" /><path className="tip" d="m238 180-32-11 24-23Z" /></g>
          </svg>
          <button className="ask" onClick={() => stage.current?.openAll()}>Twist to open</button>
        </>
      )}
      {ask === 'ten' && <button className="ask all" onClick={() => stage.current?.openAll()}>Open all</button>}
      {open && (
        <div className="after">
          <button className="btn red" onClick={onAway}>Into the cabinet</button>
          {game.can(1) && <button className="btn" onClick={() => game.turn(1)}>Turn again<span>{num(game.price(1))}</span></button>}
        </div>
      )}
      {drawer && <button className="shut" aria-label="Close the cabinet" onClick={() => stage.current?.setDrawer(false)}><svg viewBox="0 0 20 20" aria-hidden><path d="m4 4 12 12M16 4 4 16" /></svg></button>}
      {!drawer && !open && !ask && !busy && (
        <nav className="dock" aria-label="Where you are">
          <Link to={place.before.href} aria-label={`Previous machine: ${place.before.type.title}`}><svg viewBox="0 0 20 20" aria-hidden><path d="M12.5 4 6.5 10l6 6" /></svg></Link>
          <button key={stored} className={stored ? 'tab got' : 'tab'} aria-label={`Open the cabinet. ${found} of ${total} figures found.`}
            onPointerDown={e => { drag.current = { y: e.clientY, far: 0 }; e.currentTarget.setPointerCapture(e.pointerId); }}
            onPointerMove={e => {
              const d = drag.current;
              if (!d) return;
              d.far = d.y - e.clientY;
              if (d.far > 8) { setPulling(true); stage.current?.pull(Math.min(1, d.far / (window.innerHeight * 0.7))); }
            }}
            onPointerUp={() => { const d = drag.current; drag.current = null; setPulling(false); if (d && d.far > 8) stage.current?.setDrawer(d.far > 50); }}
            onPointerCancel={() => { drag.current = null; setPulling(false); stage.current?.setDrawer(false); }}
            onClick={() => { if (stage.current?.drawer === 0) stage.current.setDrawer(true); }}>
            <svg viewBox="0 0 24 24" aria-hidden><path d="M3 2h18v20H3zM3 9h18M3 15.5h18" /><path d="M7 6.5h2m2.500 0h1.500m2.500 0h1.500M7 13h2m5 0h3M8 19.500h8" /></svg>
            {found}/{total}
          </button>
          <Link to={place.after.href} aria-label={`Next machine: ${place.after.type.title}`}><svg viewBox="0 0 20 20" aria-hidden><path d="m7.500 4 6 6-6 6" /></svg></Link>
        </nav>
      )}
    </>
  );
}
