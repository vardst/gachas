import { useEffect, useState, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import { ALL_TYPES, combosForType } from '../data/types';
import { machineImage } from '../lib/words';

const TIERS = ['S', 'A', 'B', 'C', 'D'] as const;
type Tier = (typeof TIERS)[number] | 'unranked';
type Rankings = Record<Tier, string[]>;
// Same key as the first version of the page, so old rankings still load.
const STORAGE_KEY = 'gacha-tier-rankings-v2';
const KEYS = Object.keys(ALL_TYPES);
const empty = (): Rankings => ({ S: [], A: [], B: [], C: [], D: [], unranked: [...KEYS] });

function load(): Rankings {
  const r = empty();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Rankings>;
    const seen = new Set<string>();
    for (const t of TIERS) {
      r[t] = (Array.isArray(saved[t]) ? saved[t] : []).filter(k => ALL_TYPES[k] && !seen.has(k) && seen.add(k));
    }
    r.unranked = KEYS.filter(k => !seen.has(k));
  } catch { /* nothing saved, or not readable */ }
  return r;
}

export default function TierList() {
  const [ranks, setRanks] = useState<Rankings>(load);
  const [held, setHeld] = useState<string | null>(null);
  const [over, setOver] = useState<Tier | null>(null);
  const [undo, setUndo] = useState<Rankings | null>(null);

  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(ranks)); } catch { /* private mode */ } }, [ranks]);

  function place(key: string, tier: Tier) {
    setRanks(r => {
      const next = { ...r };
      for (const t of Object.keys(next) as Tier[]) next[t] = next[t].filter(k => k !== key);
      next[tier] = [...next[tier], key];
      return next;
    });
    setHeld(null); setOver(null); setUndo(null);
  }
  const tray = (tier: Tier) => ({
    onDragOver: (e: DragEvent) => { e.preventDefault(); setOver(tier); },
    onDragLeave: (e: DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); },
    onDrop: (e: DragEvent) => { e.preventDefault(); if (held) place(held, tier); },
  });
  const ranked = KEYS.length - ranks.unranked.length;
  const items = (tier: Tier) => ranks[tier].map(k => (
    <button key={k} className="mini" draggable aria-pressed={held === k}
      onClick={e => { e.stopPropagation(); setHeld(held === k ? null : k); }}
      onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', k); setHeld(k); }}
      onDragEnd={() => { setHeld(null); setOver(null); }}>
      <img src={machineImage(k)} alt="" draggable={false} width={440} height={680} />
      <span>{ALL_TYPES[k].title}</span>
    </button>
  ));

  return (
    <main className="tiers">
      <div className="intro">
        <h1>Rank the machines</h1>
        <p>Drag a machine to a shelf, or tap it and then tap the shelf. Your ranking stays in this browser.</p>
      </div>
      <div className="tier-bar">
        <span>{ranked} of {KEYS.length} ranked</span>
        {undo ? <button className="btn" onClick={() => { setRanks(undo); setUndo(null); }}>Bring my ranking back</button>
          : ranked > 0 && <button className="btn" onClick={() => { setUndo(ranks); setRanks(empty()); setHeld(null); }}>Clear the shelves</button>}
      </div>
      {TIERS.map(t => (
        <section key={t} className={`shelf t${t}${over === t ? ' over' : ''}${held ? ' ready' : ''}`} {...tray(t)} onClick={() => held && place(held, t)}>
          <button className="letter" disabled={!held} aria-label={held ? `Put ${ALL_TYPES[held].title} on shelf ${t}` : `Shelf ${t}`}>{t}</button>
          <div className="minis">{items(t)}{ranks[t].length === 0 && <p>{held ? 'Put it here' : 'Empty'}</p>}</div>
        </section>
      ))}
      <section className={`pool${over === 'unranked' ? ' over' : ''}`} {...tray('unranked')} onClick={() => held && !ranks.unranked.includes(held) && place(held, 'unranked')}>
        <h2>{ranks.unranked.length ? 'Not ranked yet' : 'All ranked'}</h2>
        <div className="minis">{items('unranked')}</div>
      </section>
      {held && (
        <div className="held" role="status">
          <b>{ALL_TYPES[held].title}</b>
          {TIERS.map(t => <button key={t} className="btn" onClick={() => place(held, t)}>{t}</button>)}
          <Link to={`/play/${combosForType(held)[0].slug}`}>Play it</Link>
        </div>
      )}
    </main>
  );
}
