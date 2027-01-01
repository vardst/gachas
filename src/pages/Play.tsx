import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { banners, combos, currencies, getCombo, guarantees, type Combo } from '../data/primitives';
import { ALL_TYPES, combosForType } from '../data/types';
import { roster } from '../data/roster';
import { rulesFor } from '../engine/rules';
import Meters from '../play/Meters';
import Machine from '../play/Machine';
import { worldFor } from '../three/worlds';
import { useGacha } from '../lib/useGacha';
import { measuredFor, NET_NAMES, num, pct, reason, typeOf, variant } from '../lib/words';

export default function Play() {
  const { slug = '' } = useParams();
  const combo = getCombo(slug);
  if (!combo) {
    return (
      <main className="lost"><h1>No such machine</h1><p>Nothing in the hall is called “{slug}”.</p><Link to="/" className="btn red">See the machines</Link></main>
    );
  }
  // A machine with other settings is another machine, with its own counters.
  return <Table key={combo.slug} combo={combo} />;
}

function Table({ combo }: { combo: Combo }) {
  const game = useGacha(combo);
  const { state } = game;
  const type = typeOf(combo);
  const rules = rulesFor(combo);
  const { average, ninety } = measuredFor(combo.slug);
  const navigate = useNavigate();
  const go = (want: Parameters<typeof variant>[1]) => navigate(`/play/${variant(combo, want).slug}`, { replace: true });
  const keys = Object.keys(ALL_TYPES);
  const at = keys.indexOf(type.key);
  const near = (d: number) => ALL_TYPES[keys[(at + d + keys.length) % keys.length]];
  const same = combos.filter(c => c.dist.id === combo.dist.id);
  const offers = (pick: (c: Combo) => string) => new Set(same.map(pick));
  const inBanner = offers(c => c.banner.id), inNet = offers(c => c.guarantee.id), inMoney = offers(c => c.currency.id);

  useEffect(() => { document.title = `${type.title} · Gacha Lab`; return () => { document.title = 'Gacha Lab'; }; }, [type.title]);

  return (
    <main className="play" data-night={worldFor(type.key).night || undefined}>
      <Machine combo={combo} type={type} game={game} />

      <div className="panel">
        <h1>{type.title}</h1>
        <p className="lead">{type.flavor}</p>

        <Meters combo={combo} game={game} />

        <section>
          <h2>Your toys</h2>
          <p>{Object.keys(state.owned).length} of {roster.length} found{state.turns > 0 && <> in {num(state.turns)} {state.turns === 1 ? 'turn' : 'turns'}, worth {num(state.spent)} coins</>}.</p>
          <ul className="toys">
            {roster.map(u => {
              const n = state.owned[u.id] ?? 0;
              return (
                <li key={u.id} className={n ? `got r${u.rarity}` : `r${u.rarity}`} title={`${u.name}, ${u.rarity}★`}>
                  <img src={u.image} alt={n ? `${u.name}, ${u.rarity} star, ${n} owned` : `${u.rarity} star toy, not found yet`} width={320} height={320} loading="lazy" />
                  {n > 1 && <b>×{n}</b>}
                </li>
              );
            })}
          </ul>
          {state.history.length > 0 && (
            <details>
              <summary>Every capsule so far</summary>
              <ol className="log" reversed start={state.history.length}>
                {state.history.slice(-100).reverse().map((h, i) => (
                  <li key={state.history.length - i} className={`r${h.rarity}`}>{h.unit.name} {h.rarity}★{reason(h) && <span>, {reason(h)}</span>}</li>
                ))}
              </ol>
            </details>
          )}
          {state.turns > 0 && <button className="btn" disabled={game.busy} onClick={game.reset}>Start over</button>}
        </section>

        <section>
          <h2>How kind is it?</h2>
          <dl className="facts">
            <div><dt>{num(average)}</dt><dd>turns for a 5★ on average</dd></div>
            <div><dt>{num(ninety)}</dt><dd>turns until 9 in 10 people have one</dd></div>
            <div><dt>{pct(rules.five)}</dt><dd>listed 5★ odds{combo.dist.id === 'box' ? ' with a full box' : ''}</dd></div>
            <div><dt>{pct(rules.four)}</dt><dd>listed 4★ odds{combo.dist.id === 'box' ? ' with a full box' : ''}</dd></div>
          </dl>
          <p className="small">Measured by playing this exact machine 200,000 times, ten turns at a time.</p>
          <ul className="notes">
            {combo.example && <li>Seen in {combo.example}.</li>}
            {combo.notes.map(n => <li key={n}>{n}</li>)}
          </ul>
        </section>

        <section>
          <h2>Change the rules</h2>
          <div className="settings">
            <label><span>Safety net</span>
              <select value={combo.guarantee.id} disabled={game.busy} onChange={e => go({ guarantee: e.target.value })}>
                {guarantees.filter(g => inNet.has(g.id)).map(g => <option key={g.id} value={g.id}>{NET_NAMES[g.id]}</option>)}
              </select>
            </label>
            <label><span>Banner</span>
              <select value={combo.banner.id} disabled={game.busy} onChange={e => go({ banner: e.target.value })}>
                {banners.filter(b => inBanner.has(b.id)).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </label>
            <label><span>Money</span>
              <select value={combo.currency.id} disabled={game.busy} onChange={e => go({ currency: e.target.value })}>
                {currencies.filter(c => inMoney.has(c.id)).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          </div>
          <p className="small">{combo.banner.desc}. {combo.currency.desc}. Changing a rule starts a fresh machine.</p>
        </section>

        <nav className="next" aria-label="Other machines">
          <Link to={`/play/${combosForType(near(-1).key)[0].slug}`}>← {near(-1).title}</Link>
          <Link to={`/play/${combosForType(near(1).key)[0].slug}`}>{near(1).title} →</Link>
        </nav>
      </div>
    </main>
  );
}
