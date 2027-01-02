import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Combo } from '../data/primitives';
import {
  addMoney, canAfford, cloneState, craft, newState, pickSpark, priceOf, pull, redeemSpark, refillBox, toggleWish,
} from '../engine/engine';
import { RNG } from '../engine/rng';
import type { EngineState, PullResult } from '../engine/types';

/** Plays an opening. `next` is the state once the capsules are out. */
export type Opener = (results: PullResult[], next: EngineState) => Promise<void>;

/**
 * One visitor at one machine. The counters on screen change only once the capsules are open,
 * so the meters never give away what is inside.
 */
export function useGacha(combo: Combo) {
  const opener = useRef<Opener | null>(null);
  const [rng] = useState(() => new RNG());
  const [state, setState] = useState<EngineState>(() => newState(rng, combo));
  const [results, setResults] = useState<PullResult[]>([]);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const live = useRef(state);
  useEffect(() => { live.current = state; }, [state]);

  const run = useCallback((act: (s: EngineState) => PullResult[]): boolean => {
    if (lock.current) return false;
    const next = cloneState(live.current);
    const got = act(next);
    if (got.length === 0) return false;
    lock.current = true;
    setBusy(true);
    setResults([]);
    void (async () => {
      try { await opener.current?.(got, next); } catch (e) { console.error(e); }
      live.current = next;
      setState(next);
      setResults(got);
      setBusy(false);
      lock.current = false;
    })();
    return true;
  }, []);

  const change = useCallback((act: (s: EngineState) => void) => {
    if (lock.current) return;
    const next = cloneState(live.current);
    act(next);
    live.current = next;
    setState(next);
  }, []);

  const actions = useMemo(() => ({
    turn: (n: number) => run(s => pull(rng, s, combo, n)),
    spark: (id: string) => run(s => { const r = redeemSpark(s, combo, id); return r ? [r] : []; }),
    craft: (id: string) => run(s => { const r = craft(s, combo, id); return r ? [r] : []; }),
    pickSpark: (id: string) => change(s => pickSpark(s, id)),
    wish: (id: string) => change(s => toggleWish(s, id)),
    addMoney: () => change(s => addMoney(s, combo)),
    refill: () => change(s => refillBox(s, combo)),
    reset: () => { if (!lock.current) { const s = newState(rng, combo); live.current = s; setState(s); setResults([]); } },
    dismiss: () => setResults([]),
    /** The stage says here how capsules are opened. */
    setOpener: (o: Opener | null) => { opener.current = o; },
  }), [rng, combo, run, change]);

  return {
    ...actions, state, results, busy,
    can: (n: number) => canAfford(state, combo, n),
    price: (n: number) => priceOf(state, combo, n),
  };
}
export type Gacha = ReturnType<typeof useGacha>;
