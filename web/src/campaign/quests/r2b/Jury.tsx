import { Frame, Matrix, Note, answer, num, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

const LEFT = 25;
const RIGHT = 103;
const ROW = 23;
/** One colour per juror, for its arcs and for its row in the table. */
const HUES = ['warm', 'cool', 'plain'];

function read([[sugar, splits, rate], wanted]: Fixture) {
  return { sugar: sugar as number[], splits: splits as number[][], rate: Number(rate), wanted: wanted as number[] };
}
/** The rule itself, juror by juror, so the replay can say where a spell first leaves it. */
function rounds(sugar: number[], splits: number[][], rate: number) {
  let guess = sugar.map(() => 0);
  return [guess, ...splits.map(side => {
    const miss = sugar.map((y, tree) => y - guess[tree]);
    const mean = (which: number) => {
      const part = miss.filter((_, tree) => side[tree] === which);
      return part.reduce((total, x) => total + x, 0) / part.length;
    };
    const leaf = [mean(0), mean(1)];
    return guess = guess.map((g, tree) => g + rate * leaf[side[tree]]);
  })];
}
const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-8, 1e-7 * Math.abs(b));
/** Two numbers as text, written out in full when rounding would make them look alike. */
const apart = (sent: number, wanted: number) => say(sent) === say(wanted) && !close(sent, wanted)
  ? [sent, wanted].map(x => String(+x.toPrecision(10))) : [say(sent), say(wanted)];
const jurors = (count: number) => count + (count === 1 ? ' juror' : ' jurors');
const listed = (values: number[]) => values.map(say).join(', ');

/** One guess per tree, with NaN where the spell gave none. */
function guesses(check: WorkshopCheck | undefined, trees: number) {
  const value = answer(check);
  const fits = Array.isArray(value) && value.length === trees && !check?.actual?.startsWith('A value');
  return Array.from({ length: trees }, (_, tree) => fits ? num((value as unknown[])[tree]) : NaN);
}
/** What the player's spell said with no juror seated, then one, and so on up to all of them.
 * The last one is the spell's own answer. The earlier ones are undefined if they were never run. */
function sittings({ cases, checks, painted }: Pick<ReplayProps, 'cases' | 'checks' | 'painted'>, selected: number) {
  const { sugar, splits } = read(cases[selected]);
  const from = cases.slice(0, selected).reduce((total, fixture) => total + read(fixture).splits.length, 0);
  return [...splits.map((_, seated) => painted?.[from + seated]), checks?.[selected]]
    .map(check => check && guesses(check, sugar.length));
}

function JuryBox(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { sugar, splits, rate, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const heard = sittings(props, selected);
  const final = heard[splits.length];
  const base = Math.max(1, ...sugar, ...wanted);
  const seen = heard.flatMap(step => step ?? []).filter(Number.isFinite);
  const low = Math.max(-base * .4, Math.min(0, ...seen));
  const high = Math.min(base * 2.2, Math.max(base * 1.12, ...seen.map(x => x * 1.04)));
  const at = (value: number) => +(LEFT + (RIGHT - LEFT) * Math.max(0, Math.min(1, (value - low) / (high - low)))).toFixed(2);
  const height = 8 + sugar.length * ROW;
  const trail = (tree: number) => heard.map((step, seated) => step ? step[tree] : NaN)
    .filter((_, seated) => !!heard[seated]);
  const tell = (value: number) => Number.isNaN(value) ? 'no number' : say(value);
  const label = 'A jury box for ' + sugar.length + ' orchard trees and ' + jurors(splits.length) + ' at rate ' + say(rate) + '. '
    + sugar.map((sweet, tree) => 'Tree ' + (tree + 1) + ' has sweetness ' + say(sweet) + ' and should end at ' + say(wanted[tree])
      + (final ? '. Your spell ends at ' + tell(final[tree])
        + (trail(tree).length > 1 ? ', after passing ' + trail(tree).slice(0, -1).map(tell).join(', ') : '') : '') + '.').join(' ')
    + (check ? '' : ' The jury has not sat yet.');
  return <Frame {...props} label="Orchards" keys="Apple: true sweetness. Dashed ring: where the rule ends. Each arc is one juror’s move, in that juror’s colour."
    detail={fixture => {
      const orchard = read(fixture);
      return <>{orchard.sugar.join(' ')}<br />{jurors(orchard.splits.length)}<br />rate {orchard.rate}</>;
    }}>
    <svg className="r2b-jury" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
      <rect className="r2b-night" x=".5" y=".5" width="129" height={height - 1} rx="3" />
      {sugar.map((sweet, tree) => {
        const y = 17 + tree * ROW;
        const end = final?.[tree] ?? NaN;
        const right = close(end, wanted[tree]);
        return <g key={tree}>
          <text className="r2b-start" x="3" y={y + 2}>tree {tree + 1}</text>
          <path className="r2b-ground" d={'M' + LEFT + ' ' + y + 'H' + RIGHT} />
          <circle className="r2b-apple" cx={at(sweet)} cy={y} r="3.6" />
          <path className="r2b-stem" d={'M' + at(sweet) + ' ' + (y - 3.6) + 'q.6-2.6 3-3'} />
          <text className="r2b-gold r2b-small" x={at(sweet)} y={y + 11}>{say(sweet)}</text>
          {!close(wanted[tree], sweet) && <circle className="r2b-due" cx={at(wanted[tree])} cy={y} r="3" />}
          {heard.slice(1).map((step, seated) => {
            const from = heard[seated]?.[tree] ?? NaN;
            const to = step?.[tree] ?? NaN;
            if (!Number.isFinite(from) || !Number.isFinite(to)) return null;
            const a = at(from);
            const b = at(to);
            // Forward hops arc above the line and hops back arc below it.
            const bend = y + (b >= a ? -11 - seated % 2 * 2 : 11 + seated % 2 * 2);
            return <path key={seated} className={'r2b-hop tone-' + HUES[seated % HUES.length]}
              d={'M' + a + ' ' + y + 'Q' + (a + b) / 2 + ' ' + bend + ' ' + b + ' ' + y} />;
          })}
          {heard.slice(0, -1).map((step, seated) => step && Number.isFinite(step[tree])
            && <circle key={seated} className="r2b-step" cx={at(step[tree])} cy={y} r="1.3" />)}
          {Number.isFinite(end) && <circle className={'r2b-end-dot ' + (right ? 'tone-good' : 'tone-bad')} cx={at(end)} cy={y} r="2.2" />}
          {check && <text className={'r2b-end ' + (right ? 'r2b-right' : 'r2b-wrong')} x="127" y={y + 2}>
            {Number.isNaN(end) ? '?' : Math.abs(end) >= 1e6 ? end.toExponential(1) : say(end)}
          </text>}
        </g>;
      })}
    </svg>
    {splits.length
      ? <Matrix label={'The side each juror puts each tree on. ' + splits.map((side, juror) =>
        'Juror ' + (juror + 1) + ': ' + side.join(', ') + '.').join(' ')}
        corner="side" cols={sugar.map((_, tree) => 'tree ' + (tree + 1))}
        rows={splits.map((_, juror) => <span className={'r2b-juror tone-' + HUES[juror % HUES.length]}>juror {juror + 1}</span>)}
        cells={splits.map(side => side.map(which => ({ text: which, tone: 'dim', shade: which ? .9 : .15 })))} />
      : <Note>No juror sits on this one.</Note>}
  </Frame>;
}

export const jury: Replay = {
  score: 'verdicts are right.',
  showcase: 1,
  // The same orchard heard by the first juror alone, then the first two, and so on.
  samples: cases => cases.flatMap(fixture => {
    const { sugar, splits, rate } = read(fixture);
    return splits.map((_, seated) => [sugar, splits.slice(0, seated), rate]);
  }),
  explain(index, cases, checks, painted) {
    const check = checks[index];
    // Sets and ranges first: some of them reach us as None.
    if (check.actual?.startsWith('A value')) {
      return 'Your spell sent back a' + check.actual.slice(1) + '. Return a list of guesses, one per tree.';
    }
    const problem = unusable(check, Array.isArray, 'a list of guesses, one per tree');
    if (problem) return problem;
    const { sugar, splits, rate, wanted } = read(cases[index]);
    const got = check.value as unknown[];
    if (check.ok) {
      return splits.length ? 'With ' + jurors(splits.length) + ' at rate ' + say(rate) + ', the jury says ' + listed(wanted)
        + ' for sweetness ' + listed(sugar) + '. So does your spell.' : 'No juror sits, so every guess stays at 0, as yours do.';
    }
    if (got.length !== sugar.length) {
      return 'Your spell sent back ' + (got.length >= 64 ? 'at least 64' : got.length) + (got.length === 1 ? ' guess' : ' guesses')
        + ' for ' + sugar.length + ' trees. It needs one for each tree, in order.';
    }
    const tree = wanted.findIndex((due, i) => !close(num(got[i]), due));
    if (tree < 0) return 'The jury’s guesses are ' + listed(wanted) + '. Return them as plain numbers in one list.';
    const [mine, due] = Number.isNaN(num(got[tree])) ? [show(got[tree], 14), say(wanted[tree])] : apart(num(got[tree]), wanted[tree]);
    const truth = 'Tree ' + (tree + 1) + ' has sweetness ' + say(sugar[tree]) + '. '
      + (splits.length ? 'After ' + jurors(splits.length) : 'With no juror seated')
      + ' the rule puts it at ' + due + ', but your spell says ' + mine + '.';
    const heard = sittings({ cases, checks, painted }, index);
    const rule = rounds(sugar, splits, rate);
    const first = heard.findIndex((step, seated) => !!step && step.some((x, i) => !close(x, rule[seated][i])));
    // Only numbers count here: a spell that crashes with no juror has not guessed anything.
    const early = !!splits.length && !!heard[0]?.some(x => Number.isFinite(x) && x !== 0);
    return truth + (early ? ' Even with no juror seated, your guesses are not all 0.'
      : first > 0 && first < splits.length ? ' It first misses with ' + jurors(first) + ' seated.' : '');
  },
  View: JuryBox,
};
