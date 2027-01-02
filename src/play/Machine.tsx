import { Fragment, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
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
import { type Ask, type Marks, PhoneStage } from '../three/phone';
import PhoneHud from './PhoneHud';
import { insideFor } from '../data/insides';
import { nerdRows, sparkReady, status, waiting } from './status';

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const narrow = window.matchMedia('(max-width: 860px)');
const onNarrow = (f: () => void) => { narrow.addEventListener('change', f); return () => narrow.removeEventListener('change', f); };
/** Counts the turns that can still be paid for, as far as the stack of coins shows them. */
const payable = (game: Gacha) => [5, 4, 3, 2, 1].find(n => game.can(n)) ?? 0;

function dress(stage: Stage, combo: Combo, s: EngineState): void {
  const m = stage.machine;
  if (combo.dist.id === 'step_up') m.setStep(s.step);
  if (combo.dist.id === 'sugoroku') m.setTile(s.luck.tile);
  if (combo.dist.id === 'wishlist') void m.setSlots(s.wishlist).then(() => stage.wake());
  if (combo.dist.id === 'preview') m.setSlots(s.queue.map(p => p.result.unit.id), s.queue.map(p => p.result.rarity)).then(() => stage.wake());
  if (combo.dist.id === 'box') m.setCount(s.luck.box.length);
  stage.wake();
}

/** The picture fills the whole stage. On a wide screen the machine stands right of the lettering, on a phone under it. */
function fit(stage: Stage, el: HTMLElement): void {
  const all = el.parentElement!, w = el.clientWidth;
  if (stage instanceof PhoneStage) {
    const head = all.querySelector<HTMLElement>('.head')!;
    stage.resize(w, all.clientHeight, 0, 0, 0, head.offsetTop + head.offsetHeight + 12);
    return;
  }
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
  const phone = useSyncExternalStore(onNarrow, () => narrow.matches);
  const hand = useRef<PhoneStage | null>(null);
  const [marks, setMarks] = useState<Marks | null>(null);
  const [ask, setAsk] = useState<Ask>(null);
  const [drawer, setDrawer] = useState(false);
  const [stored, setStored] = useState(0);
  const buy = useRef<(n: 1 | 10) => boolean>(() => false);
  const away = useRef(() => {});
  /** How many turns can be paid for, up to five, and whether ten can. */
  const money = useRef<[number, boolean]>([0, false]);
  const ready = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => { turn.current = () => game.turn(1); buy.current = game.turn; }, [game]);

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
        const opt = {
          spec: { dist: combo.dist.id, theme, sign: paintSign(sign.lines, theme, pics), count: HEAP[combo.dist.id], filling: insideFor(type.key).filling, handmade: true },
          theme, table, reduced: calm(), onCrank: () => turn.current(),
          onLost: () => { setView(losses < 2 ? 'loading' : 'still'); setLosses(losses + 1); },
        };
        made = hand.current = null;
        if (phone) {
          made = hand.current = new PhoneStage(canvas.current!, {
            ...opt, onBuy: n => buy.current(n), onAsk: setAsk, onDrawer: setDrawer, onToy: setTold,
            onMarks: m => setMarks(old => (old && (['stack', 'strip', 'slot', 'top'] as const).every(k => Math.abs(old[k].x - m[k].x) + Math.abs(old[k].y - m[k].y) < 0.5) ? old : m)),
            onAway: () => away.current(), onStored: () => setStored(n => n + 1),
          });
        } else made = new Stage(canvas.current!, opt);
      } catch (e) {
        console.warn('No 3D here, showing a picture instead.', e);
        setView('still');
        return;
      }
      stage.current = made;
      dress(made, combo, now.current);
      made.setOwned(mine.current);
      hand.current?.setMoney(...money.current);
      fit(made, el);
      ro.observe(el);
      ro.observe(el.parentElement!);
      const words = el.parentElement!.querySelector('.controls');
      if (words) ro.observe(words);
      ro.observe(el.parentElement!.querySelector('.head')!);
      setView('live');
    })();
    return () => { gone = true; ro.disconnect(); made?.destroy(); stage.current = hand.current = null; setAsk(null); setDrawer(false); setMarks(null); setSpots([]); setTold(null); };
  }, [combo, type, sign, table, losses, phone]);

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
  useEffect(() => { away.current = putAway; }, [putAway]);
  const one = payable(game), tenth = game.can(10);
  useEffect(() => { money.current = [one, tenth]; if (!busy) hand.current?.setMoney(one, tenth); }, [one, tenth, busy]);
  const onStage = (e: React.MouseEvent) => {
    if (stage.current?.tookClick()) return;
    const toy = stage.current?.toyAt(e);
    if (toy) { setTold(toy); stage.current?.hop(toy.id); return; }
    setTold(null);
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
  const purse = [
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
    if (e.pointerType !== 'mouse' || phone) return;
    const toy = stage.current?.toyAt(e) ?? null;
    if (toy?.id !== told?.id) setTold(toy);
  };

  const numbers = <dl className="rows">{nerdRows(combo, state).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
  const toChoices = () => document.getElementById('choices')?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });

  return (
    <section className={`stage${open ? ' opened' : ''}${phone && (busy || ask || drawer || open) ? ' close' : ''}`} style={{ '--wall': table.wall } as React.CSSProperties} aria-label={`${type.title} machine`}>
      <canvas key={`${losses}${phone}`} ref={canvas} hidden={view === 'still'} aria-hidden onClick={onStage} onPointerMove={point} onPointerLeave={() => { if (!phone) setTold(null); }} />
      <button className="nerd" role="switch" aria-checked={nerd} onClick={flip}>Stats <span>for nerds</span><i /></button>
      <div className="head">
        <h1>{type.title.replace(' · ', '\u00a0· ').split(' ').map((w, i) => <Fragment key={i}>{i > 0 && ' '}<span>{w}</span></Fragment>)}</h1>
        {phone && nerd ? numbers : <p>{phone ? <>{place.here.number} of {place.stops.length}{!(prize || todo) && `. ${stands}`}</> : <>{does} {stands}</>}</p>}
        {phone && !busy && (prize || todo) && <button className="chip" onClick={prize ? () => game.spark(prize.id) : toChoices}>{prize ? `Take ${prize.name}` : todo}</button>}
      </div>
      {phone && <button className={broke ? 'pill broke' : 'pill'} disabled={busy} onClick={game.addMoney} aria-label={`You have ${purse}. ${more}`}><i aria-hidden />{num(combo.currency.id === 'tickets' ? state.tickets : combo.currency.id === 'dual' ? state.coins + state.paid : state.coins)}<b aria-hidden>+</b></button>}
      <div className="scene" ref={box}>
        {view !== 'live' && <img className="still" src={machineImage(type.key)} alt={`The ${type.title} machine`} />}
      </div>
      {open && view === 'live' && results.map((r, i) => spots[i] && (
        <Label key={i} spot={spots[i]} scene={box} one={results.length === 1} rarity={r.rarity} name={r.unit.name} why={(phone && results.length > 1 ? '' : reason(r)) || (phone && results.findIndex(x => x.unit.id === r.unit.id) === i && state.owned[r.unit.id] === results.filter(x => x.unit.id === r.unit.id).length ? 'New' : '')} />
      ))}
      {unit && told && <p className="told" style={{ left: `${told.x * 100}%`, top: `${told.y * 100}%` }}>{unit.name} {unit.rarity}★{!state.owned[unit.id] && ', not won yet'}{state.owned[unit.id] > 1 && ` ×${state.owned[unit.id]}`}</p>}
      {open && view === 'still' && (
        <ul className="flat-results" onClick={putAway}>
          {results.map((r, i) => <li key={i} className={`r${r.rarity}`}><img src={r.unit.image} alt="" /><b>{r.unit.name}</b> {r.rarity}★</li>)}
        </ul>
      )}
      <p className="sr" role="status">{open && `You got ${results.map(r => `${r.unit.name}, ${r.rarity} star${reason(r) ? `, ${reason(r)}` : ''}`).join('; ')}`}</p>
      {phone ? (
        <PhoneHud game={game} stage={hand} marks={marks} ask={ask} drawer={drawer} open={open} played={state.history.length > 0} found={owned.length} total={roster.length} stored={stored}
          place={place} onAway={putAway} />
      ) : (
        <div className="controls">
          <div className="turns">
            <button className="btn red" disabled={busy || broke} onClick={() => game.turn(1)}>Turn once<span>{num(game.price(1))}</span></button>
            <button className="btn" disabled={busy || !game.can(10)} onClick={() => game.turn(10)}>Turn ten times<span>{num(game.price(10))}</span></button>
            {open && <button className="btn away" onClick={putAway}>{results.length === 1 ? 'Put it in the cabinet' : 'Put them in the cabinet'}</button>}
            {prize && !busy && !open && <button className="btn todo" onClick={() => game.spark(prize.id)}>Take {prize.name}</button>}
            {todo && !busy && !open && <button className="btn todo" onClick={toChoices}>{todo}</button>}
          </div>
          <p className="purse">You have {purse}. {owned.length} of {roster.length} figures found. <button className={broke ? 'broke' : ''} disabled={busy} onClick={game.addMoney}>{more}</button></p>
        </div>
      )}
      {!phone && nerd && numbers}
      {!phone && (
        <nav className="place" aria-label="Where you are">
          <Link to={place.before.href}><span aria-hidden>← </span>{place.before.type.title.replace(' · ', '\u00a0· ')}</Link>
          <b>{place.here.number} of {place.stops.length}</b>
          <Link to={place.after.href}>{place.after.type.title.replace(' · ', '\u00a0· ')}<span aria-hidden> →</span></Link>
        </nav>
      )}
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
