import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { banners, currencies, guarantees, type Combo } from '../data/primitives';
import { ALL_TYPES, combosForType, type GachaType } from '../data/types';
import { machineImage, measuredFor, MECHANICS, NET_NAMES } from '../lib/words';

interface Row { type: GachaType; variants: Combo[] }
const ROWS: Row[] = Object.values(ALL_TYPES).map(type => ({ type, variants: combosForType(type.key) }));
const SORTS = { usual: 'Usual order', kind: 'Kindest first', harsh: 'Harshest first', name: 'By name' };

export default function Hall() {
  const [params, setParams] = useSearchParams();
  const get = (k: string) => params.get(k) ?? '';
  // Typing stays local so that no keystroke waits for the address bar.
  const [q, setQ] = useState(get('q'));
  const dist = get('kind'), banner = get('banner'), net = get('net'), money = get('coins'), sort = get('sort');
  const [open, setOpen] = useState(false);
  const active = [dist, net, banner, money, sort].filter(Boolean).length;
  const set = (k: string, v: string) => setParams(p => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); return n; }, { replace: true });

  const found = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const rows = ROWS.flatMap(({ type, variants }) => {
      const fits = variants.filter(c =>
        (!dist || c.dist.id === dist) && (!banner || c.banner.id === banner)
        && (!net || c.guarantee.id === net) && (!money || c.currency.id === money));
      const text = `${type.title} ${type.flavor} ${variants.map(c => `${c.example} ${c.guarantee.name}`).join(' ')}`.toLowerCase();
      if (fits.length === 0 || !words.every(w => text.includes(w))) return [];
      return [{ type, combo: fits[0], count: variants.length, ...measuredFor(fits[0].slug) }];
    });
    if (sort === 'kind') rows.sort((a, b) => a.average - b.average);
    if (sort === 'harsh') rows.sort((a, b) => b.average - a.average);
    if (sort === 'name') rows.sort((a, b) => a.type.title.localeCompare(b.type.title));
    return rows;
  }, [q, dist, banner, net, money, sort]);

  const groups = sort
    ? [{ id: 'all', name: SORTS[sort as keyof typeof SORTS] ?? 'All machines', text: 'Measured over 200,000 turns each.', rows: found }]
    : MECHANICS.map(m => ({ ...m, rows: found.filter(r => r.combo.dist.id === m.id) })).filter(g => g.rows.length > 0);

  return (
    <main className="hall">
      <div className="intro">
        <h1>39 capsule machines, 39 ways to treat a player</h1>
        <p>Each one runs on the rules of a different kind of gacha. The coins are pretend, the odds are real. Turn a few cranks and see which ones feel fair.</p>
      </div>

      <div className={open ? 'filters open' : 'filters'} role="search">
        <label className="find"><span>Find a machine</span>
          <input type="search" placeholder="Genshin, pity, box…" value={q} onChange={e => { setQ(e.target.value); set('q', e.target.value); }} />
        </label>
        <button className="btn more" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Fewer filters' : active ? `Filters (${active})` : 'Filters'}</button>
        <Pick label="Kind" value={dist} onChange={v => set('kind', v)} any="Any kind" options={MECHANICS.map(m => [m.id, m.name])} />
        <Pick label="Safety net" value={net} onChange={v => set('net', v)} any="Any" options={guarantees.map(g => [g.id, NET_NAMES[g.id]])} />
        <Pick label="Banner" value={banner} onChange={v => set('banner', v)} any="Any" options={banners.map(b => [b.id, b.name])} />
        <Pick label="Money" value={money} onChange={v => set('coins', v)} any="Any" options={currencies.map(c => [c.id, c.name])} />
        <Pick label="Order" value={sort} onChange={v => set('sort', v)} any={SORTS.usual} options={Object.entries(SORTS).filter(([k]) => k !== 'usual')} />
        {[...params.keys()].length > 0 && <button className="btn" onClick={() => { setQ(''); setParams({}, { replace: true }); }}>Clear</button>}
      </div>
      <p className="sr" role="status">{found.length} machines shown</p>

      {found.length === 0 && (
        <div className="none"><h2>No machine like that</h2><p>Try fewer filters or another word.</p></div>
      )}
      {groups.map((g, gi) => (
        <section key={g.id} className="aisle">
          <div className="aisle-head"><h2>{g.name}</h2><p>{g.text}</p></div>
          <ul>
            {g.rows.map(({ type, combo, average }, i) => (
              <li key={type.key}>
                <Link to={`/play/${combo.slug}`}>
                  <img src={machineImage(type.key)} alt="" width={440} height={680} loading={gi === 0 && i < 8 ? 'eager' : 'lazy'} decoding="async" />
                  <span className="tag"><b>{type.title}</b><span>5★ every {average} turns</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}

function Pick({ label, value, onChange, any, options }: {
  label: string; value: string; onChange: (v: string) => void; any: string; options: [string, string][];
}) {
  return (
    <label><span>{label}</span>
      <select value={value} onChange={e => onChange(e.target.value)} data-set={value ? '' : undefined}>
        <option value="">{any}</option>
        {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  );
}
