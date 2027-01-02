import { useCallback, useState } from 'react';

const KEY = 'gacha-nerd';
const read = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

/** Stats for nerds: off until asked for, then remembered for every machine. */
export function useNerd(): [boolean, () => void] {
  const [on, setOn] = useState(read);
  const flip = useCallback(() => {
    const next = !on;
    setOn(next);
    try { localStorage.setItem(KEY, next ? '1' : '0'); } catch { /* A private window forgets it, which is fine. */ }
  }, [on]);
  return [on, flip];
}
