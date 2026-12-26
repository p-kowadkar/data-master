import { Frame, list, num, say, show } from '../../kit';
import { printed } from '../../replay';
import type { Replay, ReplayProps } from '../../kit';
import { problem } from './problem';

type March = [[number[], number, number], number[]];

/** The same closeness the game's own checker asks for. */
const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-7 * Math.max(Math.abs(a), Math.abs(b)), 1e-8);
const written = (values: number[]) => values.map(say).join(', ');
/** One entry of the spell's list. NaN and infinity arrive as their names, which need no quotes. */
const entry = (value: unknown, limit: number) => value === 'nan' || value === 'inf' || value === '-inf' ? value : show(value, limit);

/** The line of marchers. Above each one, what it shouts and how much of that gets through. */
function Line(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const [[scores, listener, slope], wanted] = cases[selected] as March;
  const check = checks?.[selected];
  const got = list(check?.value);
  const low = Math.min(0, ...scores, ...wanted);
  const high = Math.max(0, ...scores, ...wanted);
  const height = (value: number) => 6 + 52 * (high - Math.max(low, Math.min(high, value))) / (high - low || 1);
  const zero = height(0);
  const step = 124 / scores.length;
  const width = Math.min(15, step * .6);
  const sent = (i: number) => i < got.length ? entry(got[i], 7) : '?';
  // A list of the wrong length is wrong as a whole, even where its first entries look right.
  const fits = got.length === scores.length;
  const label = 'A line of ' + scores.length + ' marchers. The listener is at place ' + listener + ', slope ' + say(slope)
    + '. Their shouts score ' + written(scores) + '. ' + (!check ? 'Cast to see what reaches the listener.'
      : (Array.isArray(check.value) ? 'Your spell lets through ' + (got.slice(0, scores.length).map(value => entry(value, 8)).join(', ') || 'nothing')
        + (got.length > scores.length ? ' and more' : '') + '.'
        : 'Your spell sent no list of scores.') + ' The true scores are ' + written(wanted) + '.');

  return <Frame {...props} label="Processions"
    detail={([args]) => <>{show(args[0], 18)}<br />listens at {String(args[1])}, slope {String(args[2])}</>}
    keys="Dashed outline: the shout. Solid bar and number: what your spell lets through. Pale line: the true score. The gold marcher is listening.">
    <svg className="r4a-march" viewBox="0 0 130 104" role="img" aria-label={label}>
      <path className="r4a-zero" d={'M3 ' + zero + 'H127'} />
      {scores.map((score, i) => {
        const x = 3 + step * (i + .5);
        const value = num(got[i]);
        return <g key={i}>
          <rect className="r4a-shout" x={x - width / 2} y={Math.min(height(score), zero)} width={width}
            height={Math.abs(height(score) - zero)} />
          {Number.isFinite(value) && <rect className={'r4a-heard' + (fits && near(value, wanted[i]) ? '' : ' missed')}
            x={x - width / 2 + 2} y={Math.min(height(value), zero)} width={width - 4}
            height={Math.max(1, Math.abs(height(value) - zero))} />}
          {check && <path className="r4a-true" d={'M' + (x - width / 2 - 1.5) + ' ' + height(wanted[i]) + 'h' + (width + 3)} />}
          <text className="r4a-score" x={x} y="68">{check ? sent(i) : say(score)}</text>
          <path className={'r4a-marcher' + (i === listener ? ' listener' : '')}
            d={'M' + (x - 3) + ' 72h6v6h-6zM' + (x - 4.5) + ' 79h9l2 12h-13z'} />
          <text x={x} y="100">{i === listener ? 'hears' : i}</text>
        </g>;
      })}
    </svg>
  </Frame>;
}

export const procession: Replay = {
  score: 'marches heard right.',
  showcase: 1,
  explain(index, cases, checks) {
    const [[scores, listener, slope], wanted] = cases[index] as March;
    const check = checks[index];
    const wrongKind = problem(check, Array.isArray, 'a list with one score per place');
    if (wrongKind) return wrongKind;
    const got = list(check.value);
    if (check.ok) return 'Each step from place ' + listener + ', ahead or behind, takes ' + say(slope) + ' off: ' + show(wanted, 60) + '.';
    if (got.length !== scores.length) return 'The line has ' + scores.length + ' places, so send back ' + scores.length + ' scores. Yours sent '
      + (got.length > scores.length ? 'too many' : got.length) + '.';
    const i = wanted.findIndex((value, at) => !near(num(got[at]), value));
    if (i < 0) return 'Your spell sent back ' + printed(check) + '. Every entry needs to be a plain number.';
    const steps = Math.abs(i - listener);
    return 'Place ' + i + ' is ' + steps + (steps === 1 ? ' step' : ' steps') + ' from the listener, so its ' + say(scores[i])
      + ' should arrive as ' + say(wanted[i]) + '. Your spell sent ' + entry(got[i], 16) + '.';
  },
  View: Line,
};
