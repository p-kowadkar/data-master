import { say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Stage, close, count, entries, numbers } from './Stage';

type Case = [[number[], number[], number[], number], number[]];
function read(fixture: Fixture) {
  const [[noisy, noise, betas, t], wanted] = fixture as Case;
  return { noisy, noise, betas, t, wanted };
}
/** The share of the crest's strength that the given nights leave. */
const leftBy = (betas: number[]) => betas.reduce((left, beta) => left * (1 - beta), 1);
/** The crest a painter would get by believing this much of it is left. */
const restore = (noisy: number[], noise: number[], left: number) =>
  noisy.map((x, i) => (x - Math.sqrt(1 - left) * noise[i]) / Math.sqrt(left));
const listed = (check: WorkshopCheck | undefined, length: number) => numbers(entries(check), length);
const agrees = (a: number[], b: number[]) => a.every((value, i) => close(value, b[i]));
const written = (values: number[]) => values.map(say).join(', ');
/** Common slips, each with the crest it would paint. */
function slips(noisy: number[], noise: number[], betas: number[], t: number): [string, number[]][] {
  const left = leftBy(betas.slice(0, t + 1));
  const found: [string, number[]][] = [
    ['leaving all the snow on', noisy],
    ['lifting the noise off without dividing by sqrt(left)', noisy.map((x, i) => x - Math.sqrt(1 - left) * noise[i])],
  ];
  if (t > 0) {
    found.push(['counting night ' + t + ' alone', restore(noisy, noise, 1 - betas[t])],
      ['stopping before night ' + t, restore(noisy, noise, leftBy(betas.slice(0, t)))]);
  }
  if (betas.length > t + 1) found.push(['counting nights that have not fallen yet', restore(noisy, noise, leftBy(betas))]);
  return found;
}

const ZERO = 72;
const UNIT = 24;
const TALL = 1.25;
const level = (value: number) => ZERO - Math.max(-TALL, Math.min(TALL, value)) * UNIT;
/** A number squeezed to fit under its column. */
function Under({ x, y, value, kind }: { x: number; y: number; value: string; kind: string }) {
  return <text className={kind} x={x} y={y} textLength={value.length > 7 ? 28 : undefined} lengthAdjust="spacingAndGlyphs">{value}</text>;
}

function SnowPainter(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { noisy, betas, t, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const got = listed(check, wanted.length);
  const left = leftBy(betas.slice(0, t + 1));
  const night = 128 / betas.length;
  const column = 128 / wanted.length;
  const label = 'Snow has fallen on nights 0 to ' + t + '. The betas are ' + written(betas) + '.'
    + (check ? ' Those nights leave ' + say(left) + ' of the crest.' : '')
    + wanted.map((value, i) => ' Value ' + i + ': snowy ' + say(noisy[i]) + ', true ' + say(value)
      + (got ? ', yours ' + say(got[i]) : '') + '.').join('')
    + (check && !got ? ' Your spell sent no usable list.' : '');

  return <Stage {...props} label="Crests"
    detail={fixture => {
      const crest = read(fixture);
      return <>night {crest.t}<br />betas {crest.betas.map(say).join(' ')}<br />snowy {crest.noisy.map(say).join(' ')}</>;
    }}
    verdict={(fixture, result) => {
      const goal = read(fixture).wanted;
      if (!result) return 'Needs ' + written(goal);
      if (result.ok) return written(goal);
      if (result.value === null) return 'Sent None';
      const mine = listed(result, goal.length);
      if (mine) return mine.every(value => Math.abs(value) < 1e4) ? 'Sent ' + written(mine) : 'Far too large';
      const sent = entries(result);
      if (sent) return sent.length === goal.length ? 'Not numbers' : 'Sent ' + count(sent.length, 'value');
      return result.error ? 'No answer' : 'No list';
    }}
    keys={<>A flake marks the snowy value. The gold ring and number are the true crest. The bar and the number under the gold one are yours.</>}>
    <svg className="r10b-crest" viewBox="0 0 130 132" role="img" aria-label={label}>
      {betas.map((beta, i) => <g key={i}>
        <rect className={'r10b-night' + (i > t ? ' later' : '')} x={2 + i * night} y="1" width={night - 2} height="20" rx="2" />
        <text className={i > t ? 'r10b-later' : undefined} x={1 + (i + .5) * night} y="9">night {i}</text>
        <text className={i > t ? 'r10b-later' : 'r10b-strong'} x={1 + (i + .5) * night} y="17">×{say(1 - beta)}</text>
      </g>)}
      <text className="r10b-strong" x="65" y="31">
        {check ? 'nights 0 to ' + t + ' leave ' + say(left) : 'snow fell on nights 0 to ' + t}
      </text>
      <path className="r10b-zero" d={'M2 ' + ZERO + 'H128'} />
      {wanted.map((value, i) => {
        const x = 1 + (i + .5) * column;
        const mine = got?.[i];
        const tone = mine !== undefined && close(mine, value) ? 'tone-good' : 'tone-bad';
        const flake = 'M' + (x - 9) + ' ' + level(noisy[i]) + 'm-2.6 0h5.2m-2.6-2.6v5.2m-1.9-4.5 3.8 3.8m0-3.8-3.8 3.8';
        return <g key={i} className={tone}>
          {mine !== undefined && <rect className="r10b-bar" x={x - 4} y={Math.min(ZERO, level(mine))} width="8"
            height={Math.max(.8, Math.abs(level(mine) - ZERO))} />}
          {mine !== undefined && Math.abs(mine) > TALL &&
            <path className="r10b-bar" d={'M' + x + ' ' + (level(mine) + (mine > 0 ? -5 : 5)) + 'l4 ' + (mine > 0 ? 5 : -5) + 'h-8z'} />}
          <circle className="r10b-goal" cx={x} cy={level(value)} r="4.4" />
          <path className="r10b-flake" d={flake} />
          <Under x={x} y={111} value={say(value)} kind="r10b-want" />
          {check && <Under x={x} y={120} value={mine === undefined ? '?' : say(mine)} kind="r10b-mine" />}
          <text x={x} y={129}>value {i}</text>
        </g>;
      })}
    </svg>
  </Stage>;
}

export const painter: Replay = {
  score: 'crests restored.',
  explain(index, cases, checks) {
    const { noisy, noise, betas, t, wanted } = read(cases[index]);
    const check = checks[index];
    const problem = unusable(check, () => !!listed(check, wanted.length), 'a list of ' + count(wanted.length, 'number'));
    if (problem) return problem;
    const got = listed(check, wanted.length)!;
    const left = leftBy(betas.slice(0, t + 1));
    const equals = Math.abs(left - Number(left.toFixed(3))) < 1e-12 ? ' = ' : ' ≈ ';
    const truth = t > 0 ? 'Nights 0 to ' + t + ' together leave ' + betas.slice(0, t + 1).map(beta => say(1 - beta)).join(' × ')
      + equals + say(left) + ' of the crest' : 'One night of snow leaves ' + say(left) + ' of the crest';
    if (check.ok) return truth + '. Your spell restored it.';
    const i = Math.max(0, wanted.findIndex((value, j) => !close(value, got[j])));
    // Name a slip only when exactly one of them paints what the spell painted.
    const fits = slips(noisy, noise, betas, t).filter(([, crest]) => agrees(got, crest));
    return truth + ', so value ' + i + ' should be ' + say(wanted[i]) + '. Yours is ' + say(got[i])
      + (fits.length === 1 ? ', which matches ' + fits[0][0] : '') + '.';
  },
  showcase: 1,
  View: SnowPainter,
};
