import type { ReactNode } from 'react';
import type { Combo } from '../data/primitives';
import { fiveStars, getUnit, type Unit } from '../data/roster';
import { choicesFor, rulesFor } from '../engine/rules';
import { SHARDS_PER_CRAFT, STEPS, TRACK_LENGTH, WISHLIST_MAX } from '../engine/types';
import type { Gacha } from '../lib/useGacha';
import { num, pct } from '../lib/words';
import { featuredOdds, fivesOut, oddsNow, onlyThrees } from './status';

const list = (units: Unit[]) => units.map(u => u.name).join(' or ');

/**
 * What the machine owes the visitor right now. Only the rules this machine has are shown, and
 * without stats for nerds only those that ask for a choice.
 */
export default function Meters({ combo, game, nerd }: { combo: Combo; game: Gacha; nerd: boolean }) {
  const { state: s, busy } = game;
  const rules = rulesFor(combo);
  const { luck } = s;
  const dist = combo.dist.id;
  const fivesLeft = luck.box.filter(u => u.rarity === 5);
  const odds = oddsNow(combo, s);
  const choices = choicesFor(combo, s.wishlist);
  const toFloor = Math.max(1, 10 - luck.sinceFour);
  const toPity = Math.max(1, rules.hardPity - luck.sinceFive);
  const nextPrize = 5 - (luck.tile % 5);

  const featured = featuredOdds(combo, s);
  const picked = s.sparkPick ? getUnit(s.sparkPick) : undefined;
  const shardsDue = rules.shards && s.shards >= SHARDS_PER_CRAFT;
  const choice = dist === 'wishlist' || dist === 'step_up' || dist === 'box' || rules.spark > 0 || shardsDue;
  if (!nerd && !choice) return null;

  return (
    <section className="meters" id="choices">
      <h2>{nerd ? 'Where you stand' : dist === 'step_up' ? 'The five steps' : dist === 'box' && !shardsDue ? 'The box' : 'Your choice'}</h2>

      {dist === 'wishlist' && (
        <Meter title={s.wishlist.length ? `${s.wishlist.length} of ${WISHLIST_MAX} on your wishlist` : 'Choose up to three toys'}
          text={s.wishlist.length ? 'Every 5★ will be one of these.' : 'With an empty wishlist a 5★ can be any of the five.'}>
          <div className="choices">
            {fiveStars.map(u => {
              const on = s.wishlist.includes(u.id);
              return (
                <button key={u.id} className="toy-btn" aria-pressed={on} disabled={busy || (!on && s.wishlist.length >= WISHLIST_MAX)} onClick={() => game.wish(u.id)}>
                  <img src={u.image} alt="" />{u.name}
                </button>
              );
            })}
          </div>
        </Meter>
      )}

      {dist === 'step_up' && (
        <Meter title={`Next ten: ${STEPS[s.step].name.toLowerCase()}`} text="Only tens move you up a step. After the fifth it starts again.">
          <ol className="steps">
            {STEPS.map((st, i) => <li key={st.name} aria-current={i === s.step ? 'step' : undefined} className={i < s.step ? 'past' : ''}>{st.name}</li>)}
          </ol>
        </Meter>
      )}

      {nerd && dist === 'preview' && (
        <Meter title="In the window" text="They drop from left to right. A ten takes these three and seven you cannot see.">
          <ol className="window">
            {s.queue.map((p, i) => <li key={`${s.turns}-${i}`} className={`r${p.result.rarity}`}><img src={p.result.unit.image} alt="" /><b>{p.result.unit.name}</b> {p.result.rarity}★</li>)}
          </ol>
        </Meter>
      )}

      {nerd && dist === 'sugoroku' && (
        <Meter title={`Tile ${luck.tile} of ${TRACK_LENGTH}`} text={`In ${nextPrize} ${nextPrize === 1 ? 'turn' : 'turns'}: ${(luck.tile + nextPrize) % 10 === 0 ? `a 5★${rules.featuredFive.length ? `, ${list(rules.featuredFive)}` : ''}` : 'a 4★ or better'}.`}>
          <Bar value={luck.tile} max={TRACK_LENGTH} marks={[10, 20, 30]} />
        </Meter>
      )}

      {dist === 'box' && (
        <Meter title={`${luck.box.length} capsules left`} text={fivesLeft.length
          ? `Still inside: ${fivesLeft.length} ${fivesLeft.length === 1 ? 'toy' : 'toys'} with 5★ and ${luck.box.filter(u => u.rarity === 4).length} with 4★. Right now a 5★ is a ${pct(odds)} chance.`
          : luck.box.length ? 'Every 5★ is already out. A new box brings them back.' : 'Empty. The next turn opens a new box.'}>
          <Bar value={luck.box.length} max={90} />
          <button className="btn" disabled={busy || luck.box.length === 90} onClick={game.refill}>Open a new box</button>
        </Meter>
      )}

      {nerd && rules.hardPity > 0 && !fivesOut(combo, s) && (
        <Meter title={toPity === 1 ? 'The next turn is a 5★' : `5★ for certain within ${toPity} turns`}
          text={rules.softPity === 0 ? `The odds stay at ${pct(odds)} until then.`
            : luck.sinceFive >= rules.softPity ? `Soft pity is on. The next turn has a ${pct(odds)} chance.`
            : `The odds are ${pct(odds)} now and start to climb in ${rules.softPity - luck.sinceFive} ${rules.softPity - luck.sinceFive === 1 ? 'turn' : 'turns'}.`}>
          <Bar value={luck.sinceFive} max={rules.hardPity} marks={rules.softPity ? [rules.softPity] : []} hot={rules.softPity > 0 && luck.sinceFive >= rules.softPity} />
        </Meter>
      )}

      {nerd && rules.rateUp > 0 && dist !== 'wishlist' && !fivesOut(combo, s) && (featured === 0 ? (
        <Meter title={`${list(rules.featuredFive)} ${rules.featuredFive.length === 1 ? 'is' : 'are'} already out`} text="The next 5★ is one of the others. A new box brings the featured one back." />
      ) : (
        <Meter title={featured === 1 ? `The next 5★ is ${list(rules.featuredFive)}` : `${pct(featured)} chance that a 5★ is ${list(rules.featuredFive)}`}
          text={luck.carryOver ? 'You lost the last flip, so this one is owed to you.' : featured === 1 ? 'No other 5★ is left in the box.'
            : rules.adaptive ? 'Lose the flip and the next one is owed to you. Each loss in a row also adds 10% to the next flip.'
            : 'Lose the flip and the next one is owed to you.'} />
      ))}

      {nerd && rules.floor && dist !== 'sugoroku' && !onlyThrees(combo, s) && (
        <Meter title={toFloor === 1 ? 'The next turn is a 4★ or better' : `4★ or better within ${toFloor} turns`}>
          <Bar value={Math.min(9, luck.sinceFour)} max={10} dots />
        </Meter>
      )}

      {rules.spark > 0 && (
        <Meter title={picked ? `Your spark: ${picked.name}` : 'Choose your spark'}
          text={`Every turn counts. ${rules.spark} of them buy the 5★ you choose, and you have ${num(s.spark)}. You can change your mind at any time.`}>
          <Bar value={s.spark} max={rules.spark} />
          <div className="choices">
            {fiveStars.map(u => (
              <button key={u.id} className="toy-btn" aria-pressed={s.sparkPick === u.id} disabled={busy} onClick={() => game.pickSpark(u.id)}><img src={u.image} alt="" />{u.name}</button>
            ))}
          </div>
          {picked && s.spark >= rules.spark && <button className="btn red" disabled={busy} onClick={() => game.spark(picked.id)}>Take {picked.name}</button>}
        </Meter>
      )}

      {(nerd || shardsDue) && rules.shards && (
        <Meter title={`${num(s.shards)} of ${SHARDS_PER_CRAFT} shards`} text={`Duplicates pay 1, 3 or 25 shards by rarity. ${SHARDS_PER_CRAFT} make ${choices.length === 1 ? list(choices) : 'the 5★ you want'}.`}>
          <Bar value={s.shards} max={SHARDS_PER_CRAFT} />
          {s.shards >= SHARDS_PER_CRAFT && <Trade choices={choices} busy={busy} verb="Make" onPick={game.craft} />}
        </Meter>
      )}

      {nerd && !rules.floor && dist === 'flat' && (
        <Meter title={`${pct(rules.five)}, every single turn`} text={`${luck.sinceFive > 0 ? `${luck.sinceFive} turns without a 5★ so far, and it makes no difference.` : 'No pity, no floor, no memory.'}`} />
      )}
    </section>
  );
}

function Meter({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return <div className="meter"><h3>{title}</h3>{text && <p>{text}</p>}{children}</div>;
}
function Bar({ value, max, marks = [], hot, dots }: { value: number; max: number; marks?: number[]; hot?: boolean; dots?: boolean }) {
  if (dots) return <div className="dots" aria-hidden>{Array.from({ length: max }, (_, i) => <i key={i} className={i < value ? 'on' : ''} />)}</div>;
  return (
    <div className={hot ? 'bar hot' : 'bar'} aria-hidden>
      <i style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
      {marks.map(m => <u key={m} style={{ left: `${(m / max) * 100}%` }} />)}
    </div>
  );
}
function Trade({ choices, busy, verb, onPick }: { choices: Unit[]; busy: boolean; verb: string; onPick: (id: string) => void }) {
  return (
    <div className="choices">
      {choices.map(u => <button key={u.id} className="toy-btn" disabled={busy} onClick={() => onPick(u.id)}><img src={u.image} alt="" />{verb} {u.name}</button>)}
    </div>
  );
}
