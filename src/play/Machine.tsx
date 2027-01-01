import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Combo } from '../data/primitives';
import { signFor } from '../data/signs';
import { themeFor } from '../data/themes';
import type { GachaType } from '../data/types';
import type { EngineState } from '../engine/types';
import type { Gacha } from '../lib/useGacha';
import { machineImage, num, reason } from '../lib/words';
import { HEAP } from '../three/machine';
import { loadFonts, loadToyImage, paintSign } from '../three/sign';
import { type Spot, Stage } from '../three/stage';

const WALL = '#DDE8D7';
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function dress(stage: Stage, combo: Combo, s: EngineState): void {
  const m = stage.machine;
  if (combo.dist.id === 'step_up') m.setStep(s.step);
  if (combo.dist.id === 'sugoroku') m.setTile(s.luck.tile);
  if (combo.dist.id === 'wishlist') m.setSlots(s.wishlist);
  if (combo.dist.id === 'preview') m.setSlots(s.queue.map(p => p.result.unit.id), s.queue.map(p => p.result.rarity));
  if (combo.dist.id === 'box') m.setCount(s.luck.box.length);
  stage.wake();
}

/** Size the stage, and draw the floor of the page where the 3D floor meets the wall. */
function fit(stage: Stage, el: HTMLElement): void {
  stage.resize(el.clientWidth, el.clientHeight);
  el.parentElement!.style.setProperty('--line', `${Math.round(el.offsetTop + el.clientHeight * stage.horizon())}px`);
}

export default function Machine({ combo, type, game }: {
  combo: Combo; type: GachaType; game: Gacha;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const turn = useRef<() => boolean>(() => false);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [view, setView] = useState<'loading' | 'live' | 'still'>('loading');
  const sign = useMemo(() => signFor(type), [type]);
  const { state, results, busy, dismiss, setOpener } = game;
  const first = useRef(state);

  useEffect(() => { turn.current = () => game.turn(1); }, [game]);

  useEffect(() => {
    let gone = false;
    let made: Stage | null = null;
    const el = box.current!;
    const ro = new ResizeObserver(() => {
      if (!made) return;
      fit(made, el);
      if (!made.busy) setSpots(made.spots());
    });
    void (async () => {
      const [pics] = await Promise.all([Promise.all(sign.toys.map(loadToyImage)).catch(() => []), loadFonts()]);
      if (gone) return;
      const theme = themeFor(type.key);
      try {
        made = new Stage(canvas.current!, {
          spec: { dist: combo.dist.id, theme, sign: paintSign(sign.lines, theme, pics), count: HEAP[combo.dist.id] },
          theme, wall: WALL, reduced: calm(), onCrank: () => turn.current(),
        });
      } catch (e) {
        console.warn('No 3D here, showing a picture instead.', e);
        setView('still');
        return;
      }
      stage.current = made;
      dress(made, combo, first.current);
      fit(made, el);
      ro.observe(el);
      setView('live');
    })();
    return () => { gone = true; ro.disconnect(); made?.destroy(); stage.current = null; };
  }, [combo, type, sign]);

  useEffect(() => {
    setOpener(async (got, next) => {
      const s = stage.current;
      if (!s) return;
      const left = combo.dist.id === 'box' ? next.luck.box.length : null;
      setSpots(await s.play(got, left, () => dress(s, combo, next)));
    });
    return () => setOpener(null);
  }, [combo, setOpener]);

  // Settings changed without a turn: a wish, a fresh box, a new start.
  useEffect(() => { if (stage.current && !busy) dress(stage.current, combo, state); }, [combo, state, busy]);

  const putAway = useCallback(() => { void stage.current?.clear(); dismiss(); }, [dismiss]);
  const onStage = () => {
    if (stage.current?.tookClick()) return;
    if (busy) stage.current?.skip(); else if (results.length) putAway();
  };
  useEffect(() => {
    if (results.length === 0) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') putAway(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [results.length, putAway]);
  // Starting over clears the results from outside.
  useEffect(() => { if (!busy && results.length === 0) void stage.current?.clear(); }, [busy, results.length]);

  const open = results.length > 0 && !busy;
  const money = [
    combo.currency.id === 'tickets' && `${num(state.tickets)} tickets`,
    `${num(state.coins)} coins`,
    combo.currency.id === 'dual' && `${num(state.paid)} paid coins`,
  ].filter(Boolean).join(', ');
  const broke = !game.can(1);

  return (
    <section className="stage" aria-label={`${type.title} machine`}>
      <div className="scene" ref={box} onClick={onStage}>
        {view !== 'live' && <img className="still" src={machineImage(type.key)} alt={`The ${type.title} machine`} />}
        <canvas ref={canvas} hidden={view === 'still'} aria-hidden />
        {open && view === 'live' && results.map((r, i) => spots[i] && (
          <div key={i} className={`name r${r.rarity} ${results.length === 1 ? 'one' : ''}`} style={{ left: `${spots[i].x * 100}%`, top: `${(spots[i].y + spots[i].size * 1.05) * 100}%` }}>
            <b>{r.unit.name}</b> <span>{r.rarity}★</span>
            {reason(r) && <em>{reason(r)}</em>}
          </div>
        ))}
        {open && view === 'still' && (
          <ul className="flat-results">
            {results.map((r, i) => <li key={i} className={`r${r.rarity}`}><img src={r.unit.image} alt="" /><b>{r.unit.name}</b> {r.rarity}★</li>)}
          </ul>
        )}
      </div>
      <p className="sr" role="status">{open && `You got ${results.map(r => `${r.unit.name}, ${r.rarity} star${reason(r) ? `, ${reason(r)}` : ''}`).join('; ')}`}</p>
      <div className="controls">
        <div className="turns">
          <button className="btn red" disabled={busy || !game.can(1)} onClick={() => game.turn(1)}>Turn once<span>{num(game.price(1))}</span></button>
          <button className="btn red" disabled={busy || !game.can(10)} onClick={() => game.turn(10)}>Turn ten times<span>{num(game.price(10))}</span></button>
        </div>
        <div className="purse">
          <span>{money}</span>
          <button className={broke ? 'btn nudge' : 'btn'} disabled={busy} onClick={game.addMoney}>
            {combo.currency.id === 'tickets' ? 'Add 50 tickets' : combo.currency.id === 'dual' ? 'Buy 16,000 paid coins' : 'Add 16,000 coins'}
          </button>
        </div>
      </div>
    </section>
  );
}
