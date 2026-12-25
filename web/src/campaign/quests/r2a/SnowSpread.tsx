import { Bars, answer, list, num, say, show, tone, unusable } from '../../kit';
import type { Replay, ReplayProps } from '../../kit';
import type { Fixture } from '../../../workshop/exercises';
import { Board } from './Board';

const read = (fixture: Fixture) => {
  const [guesses, truth] = fixture[0] as [number[], number];
  const [bias, spread] = fixture[1] as [number, number];
  return { guesses, truth, bias, spread, mean: guesses.reduce((sum, g) => sum + g, 0) / guesses.length };
};
const near = (a: number, b: number) => Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(b));
const two = (value: unknown): value is [number, number] =>
  Array.isArray(value) && value.length === 2 && value.every(item => !Number.isNaN(num(item)));

function Snowfield(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { guesses, truth, bias, spread, mean } = read(cases[selected]);
  const check = checks?.[selected];
  const got = list(answer(check));
  const paired = got.length === 2;
  const myBias = paired ? num(got[0]) : NaN;
  const mySpread = paired ? num(got[1]) : NaN;

  // The band a spell claims: the average guess, give or take the square root of its variance.
  const reach = mySpread >= 0 ? Math.sqrt(mySpread) : NaN;
  // The axis makes room for that band, up to a point, so both of its sides stay true to scale.
  const limit = (Math.max(truth, ...guesses) - Math.min(truth, ...guesses)) * 1.5 + 4;
  const band = Math.min(limit, reach);
  const edges = [truth, ...guesses, ...(Number.isNaN(band) ? [] : [mean - band, mean + band])];
  const low = Math.min(...edges);
  const high = Math.max(...edges);
  const pad = Math.max(1, (high - low) * .14);
  const x = (depth: number) => 8 + 114 * Math.max(0, Math.min(1, (depth - low + pad) / (high - low + 2 * pad)));
  const side = (at: number) => at > 92 ? 'end' : at < 38 ? 'start' : 'middle';
  const rows = guesses.slice(0, 8);
  // Where the lines stop. A note about an oversized band goes underneath.
  const foot = 32 + rows.length * 10;
  const height = foot + (reach > limit ? 9 : 1);

  const label = 'Snow depth guesses ' + guesses.join(', ') + '. Their average is ' + say(mean) + ' and the true depth is ' + truth + '.'
    + (Number.isNaN(reach) ? '' : ' Your variance draws a band of ' + say(reach) + ' on each side of the average'
      + (reach > limit ? ', wider than the picture.' : '.'));

  return <Board {...props} label="Farms"
    keys="Gold line: true depth. Blue dashes: average guess. The band is your spread, √variance each side."
    detail={fixture => <>guesses {read(fixture).guesses.join(', ')}<br />truth {read(fixture).truth}</>}
    verdict={(fixture, result) => {
      const wanted = read(fixture);
      const good = say(wanted.bias) + ' and ' + say(wanted.spread);
      if (!result || result.ok) return (result ? '' : 'Needs ') + good;
      const value = answer(result);
      if (result.error || value === undefined) return 'No answer';
      return 'Sent ' + (two(value) ? say(value[0]) + ' and ' + say(value[1]) : show(value, 14));
    }}>
    <svg className="ml-snow" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
      {reach >= 0 && <rect className={'ml-band ' + (near(mySpread, spread) ? 'right' : 'missed')}
        x={x(mean - band)} y="24" width={Math.max(.8, x(mean + band) - x(mean - band))} height={rows.length * 10 + 7} />}
      {reach > limit && <text className="ml-band-note" x="65" y={height - 2} textAnchor="middle">your band runs off the picture</text>}
      <path className="ml-truth" d={'M' + x(truth) + ' 9V' + foot} />
      <text className="ml-truth-name" x={x(truth)} y="7" textAnchor={side(x(truth))}>truth {truth}</text>
      <path className="ml-average" d={'M' + x(mean) + ' 18V' + foot} />
      <text className="ml-average-name" x={x(mean)} y="16" textAnchor={side(x(mean))}>average {say(mean)}</text>
      {Math.abs(x(mean) - x(truth)) > 4 && <g className="ml-lean">
        <path d={'M' + x(truth) + ' 21H' + x(mean)} />
        <path d="M0 0-4-2.4-4 2.4z" transform={'translate(' + x(mean) + ' 21)' + (mean < truth ? ' rotate(180)' : '')} />
      </g>}
      {rows.map((guess, i) => {
        const y = 30 + i * 10;
        const right = guess >= mean;
        return <g key={i}>
          <path className="ml-wobble" d={'M' + x(mean) + ' ' + y + 'H' + x(guess)} />
          <path className="ml-flake" d={'M' + x(guess) + ' ' + (y - 3.5) + 'v7M' + (x(guess) - 3) + ' ' + (y - 1.75) + 'l6 3.5M'
            + (x(guess) - 3) + ' ' + (y + 1.75) + 'l6-3.5'} />
          <text x={x(guess) + (right ? 5 : -5)} y={y + 2.3} textAnchor={right ? 'start' : 'end'}>{guess}</text>
        </g>;
      })}
    </svg>
    <Bars label={'Bias squared should be ' + say(bias) + ' and variance ' + say(spread) + '. ' + (!check ? 'Cast to see yours.'
      : 'Yours: ' + (Number.isNaN(myBias) ? 'no number' : say(myBias)) + ' and ' + (Number.isNaN(mySpread) ? 'no number' : say(mySpread)) + '.')}
      rows={[
        { name: 'bias²', value: myBias, goal: bias, tone: check && near(myBias, bias) ? 'good' : tone(check) === 'cool' ? 'cool' : 'bad' },
        { name: 'variance', value: mySpread, goal: spread, tone: check && near(mySpread, spread) ? 'good' : tone(check) === 'cool' ? 'cool' : 'bad' },
      ]} />
  </Board>;
}

export const snowfield: Replay = {
  score: 'snowfields measured right.',
  showcase: 1,
  explain(index, cases, checks) {
    const { guesses, truth, bias, spread, mean } = read(cases[index]);
    const problem = unusable(checks[index], two, '[bias_squared, variance], two numbers');
    if (problem) return problem;
    const [a, b] = checks[index].value as [number, number];
    const fact = 'The average guess is ' + say(mean) + ' and truth is ' + truth + ', so bias squared is ' + say(bias)
      + '. Around that average the variance is ' + say(spread) + '.';
    if (checks[index].ok) return fact + ' Added up they make ' + say(bias + spread) + ', the average squared miss.';
    if (near(a, spread) && near(b, bias)) return fact + ' You sent the right two numbers in the wrong order.';
    const miss = guesses.reduce((sum, g) => sum + (g - truth) ** 2, 0) / guesses.length;
    if (near(b, miss) && !near(miss, spread)) return (spread === 0
      ? 'Every tree guessed ' + say(mean) + ', so they don’t wobble and variance is 0. '
      : 'Variance here is ' + say(spread) + '. ') + 'Your ' + say(b) + ' is the spread measured from the true depth, ' + truth
      + (near(a, bias) ? '. That counts the lean a second time.' : '. That folds the lean into it.');
    if (Math.abs(a - bias) <= .01 && Math.abs(b - spread) <= .01) return fact + ' Your numbers are close but not exact. Don’t round them.';
    if (near(a, bias)) return fact + ' Your bias squared is right, but your variance is ' + say(b) + '.';
    if (near(b, spread)) return fact + ' Your variance is right, but your bias squared is ' + say(a) + '.';
    return fact + ' Your spell says ' + say(a) + ' and ' + say(b) + '.';
  },
  View: Snowfield,
};
