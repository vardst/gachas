import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Combo } from '../data/primitives';
import { getUnit, roster } from '../data/roster';
import { signFor } from '../data/signs';
import { tableFor } from '../data/tables';
import { themeFor } from '../data/themes';
import type { GachaType } from '../data/types';
import type { EngineState } from '../engine/types';
import type { Gacha } from '../lib/useGacha';
import { placeOf } from '../lib/place';
import { machineImage, num, reason } from '../lib/words';
import { HEAP } from '../three/machine';
import { loadFonts, loadToyImage, paintSign } from '../three/sign';
import { type Spot, Stage } from '../three/stage';
import { insideFor } from '../data/insides';
import { nerdRows, sparkReady, status, waiting } from './status';

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function dress(stage: Stage, combo: Combo, s: EngineState): void {
  const m = stage.machine;
  if (combo.dist.id === 'step_up') m.setStep(s.step);
  if (combo.dist.id === 'sugoroku') m.setTile(s.luck.tile);
  if (combo.dist.id === 'wishlist') void m.setSlots(s.wishlist).then(() => stage.wake());
  if (combo.dist.id === 'preview') m.setSlots(s.queue.map(p => p.result.unit.id), s.queue.map(p => p.result.rarity)).then(() => stage.wake());
  if (combo.dist.id === 'box') m.setCount(s.luck.box.length);
  stage.wake();
}

/**
 * The picture fills the whole stage. On a wide screen the machine stands right of the lettering,
 * on a narrow one it keeps to the gap between the title and the buttons.
 */
function fit(stage: Stage, el: HTMLElement): void {
  const all = el.parentElement!, w = el.clientWidth;
  if (w <= 860) { stage.resize(w, all.clientHeight, el.offsetTop, el.clientHeight, 0.5, 0, []); return; }
  const words = all.querySelector<HTMLElement>('.controls')!, turns = all.querySelector<HTMLElement>('.turns')!;
  const low = words.offsetTop + words.offsetHeight + 8, end = all.querySelector<HTMLElement>('.place')!.offsetTop;
  const side = words.offsetLeft + turns.offsetWidth + 16, edge = w * 0.03;
  // The toys that come out stand under the lettering or right of it, never on it.
  stage.resize(w, all.clientHeight, el.offsetTop, el.clientHeight, 0.685, low, [
    { x: edge, y: low, w: w - 2 * edge, h: end - low },
    { x: side, y: 72, w: w - edge - side, h: end - 72 },
  ]);
}

export default function Machine({ combo, type, game, nerd, flip }: {
  combo: Combo; type: GachaType; game: Gacha; nerd: boolean; flip: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const turn = useRef<() => boolean>(() => false);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [view, setView] = useState<'loading' | 'live' | 'still'>('loading');
  const sign = useMemo(() => signFor(type), [type]);
  const { state, results, busy, dismiss, setOpener } = game;
  const now = useRef(state);
  useEffect(() => { now.current = state; }, [state]);
  const table = useMemo(() => tableFor(type.key), [type]);
  const place = placeOf(type.key);
  const owned = useMemo(() => Object.keys(state.owned), [state.owned]);
  const mine = useRef(owned);
  useEffect(() => { mine.current = owned; stage.current?.setOwned(owned); }, [owned]);
  /** The toy on the table whose name is showing. */
  const [told, setTold] = useState<{ id: string; x: number; y: number } | null>(null);
  // Counts how often the browser took the 3D away. Each time it is built again, twice at most.
  const [losses, setLosses] = useState(0);
  const ready = useRef<Promise<void>>(Promise.resolve());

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
    ready.current = (async () => {
      const [pics] = await Promise.all([Promise.all(sign.toys.map(loadToyImage)).catch(() => []), loadFonts()]);
      if (gone) return;
      const theme = themeFor(type.key);
      if (losses > 2) return;
      try {
        made = new Stage(canvas.current!, {
          spec: { dist: combo.dist.id, theme, sign: paintSign(sign.lines, theme, pics), count: HEAP[combo.dist.id], filling: insideFor(type.key).filling, handmade: true },
          theme, table, reduced: calm(), onCrank: () => turn.current(),
          onLost: () => { setView(losses < 2 ? 'loading' : 'still'); setLosses(losses + 1); },
        });
      } catch (e) {
        console.warn('No 3D here, showing a picture instead.', e);
        setView('still');
        return;
      }
      stage.current = made;
      dress(made, combo, now.current);
      made.setOwned(mine.current);
      fit(made, el);
      ro.observe(el);
      ro.observe(el.parentElement!);
      ro.observe(el.parentElement!.querySelector('.controls')!);
      ro.observe(el.parentElement!.querySelector('.head')!);
      setView('live');
    })();
    return () => { gone = true; ro.disconnect(); made?.destroy(); stage.current = null; };
  }, [combo, type, sign, table, losses]);

  useEffect(() => {
    setOpener(async (got, next) => {
      // A turn bought while the machine is still being built waits for it.
      await Promise.race([ready.current, new Promise(done => setTimeout(done, 6000))]);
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
  const [near, setNear] = useState(false);
  const approach = (to: boolean) => { setTold(null); setNear(to); void stage.current?.approach(to); };
  const onStage = (e: React.MouseEvent) => {
    if (stage.current?.tookClick()) return;
    // On a phone the figures are too small to touch, so the first tap goes up to the cabinet.
    if (!near && stage.current?.onCabinet(e)) { approach(true); return; }
    const toy = stage.current?.toyAt(e);
    if (toy) { setTold(toy); stage.current?.hop(toy.id); return; }
    setTold(null);
    if (near) { if (!stage.current?.onCabinet(e)) approach(false); return; }
    if (busy) stage.current?.skip(); else if (results.length) putAway();
    else if (stage.current?.hits(e)) game.turn(1);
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
  // A turn brings the camera back by itself.
  if (near && busy) setNear(false);
  const money = [
    combo.currency.id === 'tickets' && `${num(state.tickets)} tickets`,
    `${num(state.coins)} coins`,
    combo.currency.id === 'dual' && `${num(state.paid)} paid coins`,
  ].filter(Boolean).join(', ');
  const broke = !game.can(1);
  const more = combo.currency.id === 'tickets' ? 'Add 50 tickets' : combo.currency.id === 'dual' ? 'Buy 16,000 paid coins' : 'Add 16,000 coins';

  const [does, stands] = status(combo, state);
  const todo = waiting(combo, state), prize = sparkReady(combo, state);
  const unit = told ? getUnit(told.id) : undefined;
  const point = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const toy = stage.current?.toyAt(e) ?? null;
    if (toy?.id !== told?.id) setTold(toy);
  };

  return (
    <section className={`stage${open ? ' opened' : ''}${near ? ' close' : ''}`} style={{ '--wall': table.wall } as React.CSSProperties} aria-label={`${type.title} machine`}>
      <canvas key={losses} ref={canvas} hidden={view === 'still'} aria-hidden onClick={onStage} onPointerMove={point} onPointerLeave={() => setTold(null)} />
      <button className="nerd" role="switch" aria-checked={nerd} onClick={flip}>Stats for nerds<i /></button>
      {near && <button className="btn back" onClick={() => approach(false)}>Back to the machine</button>}
      <div className="head">
        <h1>{type.title.replace(' · ', '\u00a0· ').split(' ').map((w, i) => <Fragment key={i}>{i > 0 && ' '}<span>{w}</span></Fragment>)}</h1>
        <p>{does} {stands}</p>
      </div>
      <div className="scene" ref={box}>
        {view !== 'live' && <img className="still" src={machineImage(type.key)} alt={`The ${type.title} machine`} />}
      </div>
      {open && view === 'live' && results.map((r, i) => spots[i] && (
        <Label key={i} spot={spots[i]} scene={box} one={results.length === 1} rarity={r.rarity} name={r.unit.name} why={reason(r)} />
      ))}
      {unit && told && <p className="told" style={{ left: `${told.x * 100}%`, top: `${told.y * 100}%` }}>{unit.name} {unit.rarity}★{!state.owned[unit.id] && ', not won yet'}{state.owned[unit.id] > 1 && ` ×${state.owned[unit.id]}`}</p>}
      {open && view === 'still' && (
        <ul className="flat-results" onClick={putAway}>
          {results.map((r, i) => <li key={i} className={`r${r.rarity}`}><img src={r.unit.image} alt="" /><b>{r.unit.name}</b> {r.rarity}★</li>)}
        </ul>
      )}
      <p className="sr" role="status">{open && `You got ${results.map(r => `${r.unit.name}, ${r.rarity} star${reason(r) ? `, ${reason(r)}` : ''}`).join('; ')}`}</p>
      <div className="controls">
        <div className="turns">
          <button className="btn red" disabled={busy || broke} onClick={() => game.turn(1)}>Turn once<span>{num(game.price(1))}</span></button>
          <button className="btn" disabled={busy || !game.can(10)} onClick={() => game.turn(10)}>Turn ten times<span>{num(game.price(10))}</span></button>
          {open && <button className="btn away" onClick={putAway}>{results.length === 1 ? 'Put it in the cabinet' : 'Put them in the cabinet'}</button>}
          {prize && !busy && !open && <button className="btn todo" onClick={() => game.spark(prize.id)}>Take {prize.name}</button>}
          {todo && !busy && !open && <button className="btn todo" onClick={() => document.getElementById('choices')?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' })}>{todo}</button>}
        </div>
        <p className="purse">You have {money}. {owned.length} of {roster.length} figures found. <button className={broke ? 'broke' : ''} disabled={busy} onClick={game.addMoney}>{more}</button></p>
      </div>
      {nerd && <dl className="rows">{nerdRows(combo, state).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      <nav className="place" aria-label="Where you are">
        <Link to={place.before.href}><span aria-hidden>← </span>{place.before.type.title.replace(' · ', '\u00a0· ')}</Link>
        <b>{place.here.number} of {place.stops.length}</b>
        <Link to={place.after.href}>{place.after.type.title.replace(' · ', '\u00a0· ')}<span aria-hidden> →</span></Link>
      </nav>
    </section>
  );
}

/** The name under a toy that just came out. Spots count within the scene, labels within the stage. */
function Label({ spot, scene, one, rarity, name, why }: { spot: Spot; scene: React.RefObject<HTMLDivElement | null>; one: boolean; rarity: number; name: string; why: string }) {
  const el = scene.current;
  const top = el ? el.offsetTop + (spot.y + spot.size * 1.05) * el.clientHeight : 0;
  return (
    <div className={`name r${rarity} ${one ? 'one' : ''}`} style={{ left: `${spot.x * 100}%`, top }}>
      <b>{name}</b> <span>{rarity}★</span>
      {why && <em>{why}</em>}
    </div>
  );
}
