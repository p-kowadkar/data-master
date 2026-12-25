import { answer, num, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Stage, close } from './Stage';

type Chunk = [string, number[]];
type Case = [[Chunk[], number], Record<string, number>];
const read = (fixture: unknown) => fixture as Case;
const isDict = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const entry = (value: unknown, name: string) => isDict(value) && Object.prototype.hasOwnProperty.call(value, name) ? value[name] : undefined;
const told = (memory: Record<string, number>) => Object.entries(memory).map(([name, value]) => name + ' ' + say(value)).join(', ');
const nth = (i: number) => i + 1 + (['st', 'nd', 'rd'][i] ?? 'th');
const cut = (text: string, limit: number) => text.length > limit ? text.slice(0, limit - 1) + '…' : text;

/** The true memory of each chunk's traveler, just after that chunk. */
function truth(chunks: Chunk[], gain: number) {
  const memory = new Map<string, number>();
  return chunks.map(([name, signs]) => {
    const after = signs.reduce((h, sign) => gain * h + sign, memory.get(name) ?? 0);
    memory.set(name, after);
    return after;
  });
}

/** What the spell said for each chunk's traveler when it was run on the ribbon up to that chunk. */
function replayed(cases: Fixture[], index: number, painted?: WorkshopCheck[]) {
  const from = cases.slice(0, index).reduce((sum, fixture) => sum + read(fixture)[0][0].length, 0);
  return painted && read(cases[index])[0][0].map(([name], i) => {
    const check = painted[from + i];
    return { known: !!check && !check.error && isDict(check.value), value: entry(check?.value, name) };
  });
}

// A None here may also be a value the game cannot copy, so it is only ever called "no number".
const reading = (value: unknown) => value === undefined ? 'none' : value === null ? 'no number'
  : typeof value === 'number' ? say(value) : show(value, 7);
const entries = (dict: Record<string, unknown>) => Object.entries(dict).map(([name, value]) => cut(name + ' ' + reading(value), 18));

/** A case card's verdict: whole entries only, so a number is never cut in half without saying so. */
function sentCard(dict: Record<string, unknown>) {
  const parts = entries(dict);
  if (!parts.length) return 'Sent {}';
  let text = parts[0];
  let shown = 1;
  while (shown < parts.length && (text + ', ' + parts[shown]).length <= 22) text += ', ' + parts[shown++];
  return 'Sent ' + text + (shown < parts.length ? ', …' : '');
}

function Ribbon(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const [[chunks, gain], wanted] = read(cases[selected]);
  const check = checks?.[selected];
  const names = [...new Set(chunks.map(([name]) => name))];
  const real = truth(chunks, gain);
  const yours = replayed(cases, selected, painted);
  const final = answer(check);
  const mine = (i: number) => !yours || !yours[i].known ? '?' : reading(yours[i].value);
  const all = isDict(final) ? entries(final) : [];
  return <Stage {...props} label="Ribbons"
    detail={fixture => {
      const [[list, rate]] = read(fixture);
      return <>{list.map(([name, signs]) => name + ' [' + signs.map(say).join(' ') + ']').join(' | ')}<br />gain {say(rate)}</>;
    }}
    verdict={(fixture, result) => {
      const goal = told(read(fixture)[1]);
      if (!result) return 'Needs ' + goal;
      if (result.ok) return goal;
      return !isDict(result.value) ? 'No memories' : sentCard(result.value);
    }}
    keys="Read the ribbon from the top. Each row shows its traveler’s memory once that chunk has arrived.">
    <div className="r8b-ribbon" role="img" aria-label={'Gain ' + say(gain) + '. ' + chunks.map(([name, signs], i) =>
      'Chunk ' + (i + 1) + ', ' + name + ', signs [' + signs.join(', ') + '], true memory ' + say(real[i])
      + (yours ? ', yours ' + mine(i) : '') + '.').join(' ')}>
      {chunks.map(([name, signs], i) => {
        const value = yours?.[i].value;
        const tone = !yours ? 'tone-dim' : close(num(value), real[i]) ? 'tone-good' : 'tone-bad';
        return <div className={'r8b-knot r8b-who-' + names.indexOf(name) % 4} key={i}>
          <span className="r8b-who">{name}</span>
          <span className="r8b-signs">[{signs.map(say).join(', ')}]</span>
          <span className="r8b-memory tone-plain"><small>true</small>{say(real[i])}</span>
          <span className={'r8b-memory ' + tone}><small>yours</small>{mine(i)}</span>
        </div>;
      })}
    </div>
    <p className="kit-note">{!check ? 'Needed at the end: ' + told(wanted) + '.'
      : isDict(final) ? 'Your spell returns ' + (all.slice(0, 6).join(', ') + (all.length > 6 ? ', …' : '') || 'an empty dict') + '.'
        : 'Your spell returned no dict of memories.'}</p>
  </Stage>;
}

export const ribbon: Replay = {
  score: 'ribbons remembered.',
  showcase: 2,
  samples: cases => cases.flatMap(fixture => {
    const [[chunks, gain]] = read(fixture);
    return chunks.map((_, i) => [chunks.slice(0, i + 1), gain]);
  }),
  explain(index, cases, checks, painted) {
    const [[chunks, gain], wanted] = read(cases[index]);
    const check = checks[index];
    const problem = unusable(check, isDict, 'a dict of each traveler’s memory');
    if (problem) return problem;
    if (check.ok) return 'Each traveler kept their own memory across their chunks: ' + told(wanted) + '.';
    const real = truth(chunks, gain);
    const yours = replayed(cases, index, painted);
    const early = yours ? yours.findIndex((part, i) => part.known && !close(num(part.value), real[i])) : -1;
    if (yours && early >= 0) {
      const [name] = chunks[early];
      const { value } = yours[early];
      return 'After the ' + nth(early) + ' chunk, ' + name + ' should hold ' + say(real[early]) + '. Run on the ribbon up to there, your spell '
        + (value === undefined ? 'has no entry for ' + name + '.' : 'gives ' + reading(value) + '.');
    }
    const got = check.value as Record<string, unknown>;
    const name = Object.keys(wanted).find(key => !close(num(entry(got, key)), wanted[key]));
    if (name !== undefined) return name + ' should end at ' + say(wanted[name]) + (entry(got, name) === undefined
      ? ', but your dict has no entry for them.' : ', and your spell says ' + reading(entry(got, name)) + '.');
    const extra = Object.keys(got).find(key => entry(wanted, key) === undefined);
    return 'The memories needed are ' + told(wanted) + '.'
      + (extra === undefined ? '' : ' Your dict also holds ' + show(extra, 10) + ', who is not on the ribbon.');
  },
  View: Ribbon,
};
