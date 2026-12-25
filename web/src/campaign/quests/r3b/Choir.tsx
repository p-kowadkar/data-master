import { Frame, answer, list, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { count, fit, near, numbers, same, wrapped } from './shared';

const NEWCOMER = [900, 500, 700, 300];
/** A singer far louder than anyone in the cases, one number for each feature. */
const loud = (width: number) => Array.from({ length: width }, (_, i) => NEWCOMER[i % NEWCOMER.length]);

function read([[chant, epsilon], wanted]: Fixture) {
  return { chant: chant as number[][], epsilon: Number(epsilon), wanted: wanted as number[][] };
}
/** One traveler's normalized voice, when the spell sent one number for each feature. */
const voice = (value: unknown, width: number) => numbers(value) && value.length === width ? value : undefined;
const some = (values: number[]) => values.map(say).join(', ');

/** Traveler 1 as the spell hears them once the loud singer has joined. */
function joined(painted: ReplayProps['painted'], selected: number, travelers: number, width: number) {
  const value = list(painted?.[selected]?.value);
  return value.length === travelers + 1 ? voice(value[0], width) : undefined;
}

/** A row of bells. Each one hangs as high as its normalized number, around a middle line at zero. */
function Staff({ top, name, sung, heard, wanted, cast }: {
  top: number; name: string; sung: number[]; heard?: number[]; wanted: number[]; cast: boolean;
}) {
  const at = (x: number) => top + 18 - Math.max(-2.5, Math.min(2.5, x)) * 3.6;
  const bell = 'M-4.5 4C-3 3-3.5-4.5 0-4.5S3 3 4.5 4ZM-1.2 4.8a1.2 1.2 0 0 0 2.4 0Z';
  return <g>
    <text className="r3b-name" x="8" y={top + 20}>{name}</text>
    <path className="r3b-middle" d={'M20 ' + (top + 18) + 'H128'} />
    {sung.map((raw, i) => {
      const x = 22 + (i + .5) * 106 / sung.length;
      const got = heard?.[i];
      const tone = !cast || got === undefined ? '' : near(got, wanted[i]) ? ' right' : ' missed';
      return <g key={i}>
        <text className="r3b-faint" x={x} y={top + 4}>{fit(raw)}</text>
        {cast && <path className="r3b-ghost" d={bell} transform={'translate(' + x + ' ' + at(wanted[i]) + ') scale(1.35)'} />}
        {(!cast || got !== undefined) && <path className={'r3b-bell' + tone} d={bell}
          transform={'translate(' + x + ' ' + at(got ?? 0) + ')'} />}
        {cast && <text className={'r3b-value' + tone} x={x} y={top + 35}>{got === undefined ? '?' : fit(got)}</text>}
      </g>;
    })}
  </g>;
}

function BellChoir(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const { chant, wanted } = read(cases[selected]);
  const width = chant[0].length;
  const check = checks?.[selected];
  const rows = list(answer(check));
  const heard = chant.map((_, i) => rows.length === chant.length ? voice(rows[i], width) : undefined);
  // Without bells for traveler 1 there is nothing to hold the replay with the newcomer against.
  const after = heard[0] && joined(painted, selected, chant.length, width);
  const moved = !!after && !same(after, heard[0]!);
  const shown = chant.slice(0, 3);
  const second = shown.length * 41 + 21;
  const newcomer = some(loud(width));
  const label = 'A choir of ' + count(chant.length, 'traveler') + '. '
    + chant.map((sung, i) => 'Traveler ' + (i + 1) + ' sings ' + some(sung) + '.'
      + (!check ? '' : ' Their bells should hang at ' + some(wanted[i]) + '.'
        + (heard[i] ? ' Yours hang at ' + some(heard[i]!) + '.' : ' Yours has no bells for them.'))).join(' ')
    + (!check ? ' Nothing has been normalized yet.' : after
      ? ' With a newcomer singing ' + newcomer + ', traveler 1 hangs at ' + some(after)
        + (moved ? ', so their voice changed.' : '.') : '');
  return <Frame {...props} label="Chants"
    keys="Small numbers are what each traveler sings. Dashed outlines show where the bells belong."
    detail={fixture => <>{read(fixture).chant.map((sung, i) => <span key={i}>{some(sung)}<br /></span>)}eps {say(read(fixture).epsilon)}</>}>
    <svg className="r3b-choir" viewBox={'0 0 130 ' + (after ? second + 38 : second - 22)} role="img" aria-label={label}>
      {shown.map((sung, i) => <Staff key={i} top={i * 41} name={'T' + (i + 1)} sung={sung}
        heard={heard[i]} wanted={wanted[i]} cast={!!check} />)}
      {after && <>
        <path className="r3b-divide" d={'M2 ' + (second - 19) + 'H128'} />
        <text x="65" y={second - 10}>a newcomer joins, singing {newcomer}</text>
        <text className={moved ? 'r3b-missed' : 'r3b-right'} x="65" y={second - 2}>
          T1 {moved ? 'changes' : 'holds steady'}
        </text>
        <Staff top={second} name="T1" sung={chant[0]} heard={after} wanted={wanted[0]} cast />
      </>}
    </svg>
  </Frame>;
}

export const choir: Replay = {
  score: 'chants ring true.',
  samples: cases => cases.map(fixture => {
    const { chant, epsilon } = read(fixture);
    return [[...chant, loud(chant[0].length)], epsilon];
  }),
  showcase: 2,
  explain(index, cases, checks, painted) {
    const check = checks[index];
    const problem = wrapped(check) || unusable(check, value => Array.isArray(value) && value.every(numbers),
      'a list with one row of numbers for each traveler');
    if (problem) return problem;
    const { chant, wanted } = read(cases[index]);
    const width = chant[0].length;
    const got = check.value as number[][];
    const miss = got.length === chant.length ? got.findIndex((row, i) => !same(row, wanted[i])) : -1;
    const who = Math.max(0, miss);
    const truth = 'Measured against their own row only, traveler ' + (who + 1) + '’s ' + show(chant[who], 30)
      + ' becomes ' + show(wanted[who], 30) + '.';
    const after = joined(painted, index, chant.length, width);
    const first = got.length === chant.length ? voice(got[0], width) : undefined;
    const moved = !!after && !!first && !same(after, first);
    if (check.ok) return truth + (after && !moved ? ' Yours does that, whoever else is singing.' : ' Yours matches here.');
    if (got.length === width && got.every((row, i) => same(row, wanted.map(other => other[i])))) {
      return truth + ' Your rows are turned on their side: each holds one feature of every traveler. Send one row for each traveler.';
    }
    if (got.length !== chant.length) return truth + ' Yours sends ' + count(got.length, 'row') + ' for ' + count(chant.length, 'traveler') + '.';
    if (miss < 0) return truth + ' Return the rows as lists, in the same order.';
    // Two answers can round to the same three decimals. Then show more of them.
    const close = show(got[who], 30) === show(wanted[who], 30) && got[who].length === width;
    const off = close ? got[who].findIndex((x, i) => !near(x, wanted[who][i])) : -1;
    const sent = off < 0 ? show(got[who], 30)
      : String(+got[who][off].toPrecision(8)) + ' where ' + String(+wanted[who][off].toPrecision(8)) + ' belongs';
    return truth + ' Yours gives ' + sent + '.'
      + (moved ? ' A loud newcomer changes traveler 1 to ' + show(after, 30) + ', so your numbers depend on who else sings.' : '');
  },
  View: BellChoir,
};
