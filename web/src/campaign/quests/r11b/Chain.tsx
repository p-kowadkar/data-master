import { Frame, answer, num, say, tone, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

/** Reports in the band, how many were right, and how sure the clerk said it was. */
type Band = [number, number, number];
const bandsOf = (fixture: Fixture) => fixture[0][0] as Band[];
const filled = (fixture: Fixture) => bandsOf(fixture).filter(([n]) => n > 0);
const gapOf = ([n, hit, p]: Band) => Math.abs(hit / n - p);
const reports = (bands: Band[]) => bands.reduce((sum, [n]) => sum + n, 0);
/** The gap between the two overall averages, where opposite misses cancel. */
const averages = (bands: Band[]) => Math.abs(bands.reduce((sum, [n, hit, p]) => sum + hit - n * p, 0)) / reports(bands);
const percent = (value: number) => say(value * 100) + '%';
/** A number that fits the drawing, without cutting digits off a long one. */
const fit = (value: number) => say(value).length > 7 ? value.toExponential(1) : say(value);
const listed = (words: string[]) => words.length > 1
  ? words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1] : words[0];

/** The familiar slip a wrong number matches. It claims no more than the match. */
function likeness(got: number, bands: Band[], wanted: number) {
  const near = (value: number) => Math.abs(got - value) < 1e-9 * Math.max(1, Math.abs(value));
  const gaps = bands.map(gapOf);
  if (got < 0) return ' An error is a size, so it is never below 0.';
  if (near(averages(bands))) return ' That matches the gap between the two overall averages, where too sure and not sure enough cancel.';
  if (near(wanted * reports(bands))) return ' That matches the miss counted in reports. It still has to be shared over all ' + say(reports(bands)) + ' of them.';
  if (near(wanted * 100)) return ' That is the error in percent. Return it as a share, from 0 to 1.';
  if (bands.length < 2) return '';
  if (near(gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length)) return ' That matches the plain average of the gaps, which ignores how many reports each band holds.';
  return near(Math.max(...gaps)) ? ' That matches the worst band alone, leaving out the others.' : '';
}

const ROW = 21;
const LEFT = 24;
const WIDE = 72;
const along = (share: number) => LEFT + share * WIDE;

function Chain(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const bands = filled(cases[selected]);
  const wanted = Number(cases[selected][1]);
  const total = reports(bands);
  const got = num(answer(checks?.[selected]));
  const from = cases.slice(0, selected).reduce((sum, fixture) => sum + filled(fixture).length, 0);
  const alone = checks && painted?.slice(from, from + bands.length).map(check => num(check.value));
  const top = Math.max(.4, wanted * 1.3);
  const length = (value: number) => Math.max(0, Math.min(1, value / top)) * WIDE;
  const base = 2 + bands.length * ROW;
  let start = LEFT;
  const spoken = bands.map(band => say(band[0]) + ' reports said ' + percent(band[2]) + ' sure and '
    + percent(band[1] / band[0]) + ' were right.').join(' ');
  const heard = (value: number) => Number.isNaN(value) ? 'nothing usable' : say(value);
  return <Frame {...props} label="Dispatch ledgers"
    detail={([args]) => <>{(args[0] as Band[]).map(([n, hit, p], i) => <span key={i}>{i > 0 && <br />}{hit}/{n} at {percent(p)}</span>)}</>}
    keys="Ring: how sure the clerk said it was. Dot: how often it was right. Gold links were too sure, blue ones not sure enough. “Alone” is your spell run on that one band.">
    <svg className="r11b-chain" viewBox={'0 0 130 ' + (base + 25)} role="img" aria-label={spoken
      + ' The calibration error is ' + say(wanted) + '.'
      + (checks ? ' Your spell says ' + heard(got) + '.' : '')
      + (alone?.length ? ' Run on each band by itself it says ' + listed(alone.map(heard)) + '.' : '')}>
      {bands.map((band, i) => {
        const [n, hit, p] = band;
        const y = 2 + i * ROW;
        const share = hit / n;
        const side = p > share ? 'r11b-over' : 'r11b-under';
        const read = alone?.[i];
        return <g key={i}>
          <text className="strong" x="2" y={y + 15}>×{say(n)}</text>
          <text x={LEFT} y={y + 6}>said {percent(p)} · right {percent(share)}</text>
          <path className="r11b-track" d={'M' + LEFT + ' ' + (y + 13) + 'h' + WIDE + 'M' + LEFT + ' ' + (y + 10) + 'v6m' + WIDE + ' -6v6'} />
          <path className={'r11b-link ' + side} d={'M' + along(p) + ' ' + (y + 13) + 'H' + along(share)} />
          <circle className="r11b-said" cx={along(p)} cy={y + 13} r="2.8" />
          <circle className="r11b-right" cx={along(share)} cy={y + 13} r="1.7" />
          {read !== undefined && <text className={'mark tone-' + (Math.abs(read - gapOf(band)) < 1e-6 ? 'good' : 'bad')}
            x="128" y={y + 15} textAnchor="end">alone {Number.isNaN(read) ? '?' : fit(read)}</text>}
        </g>;
      })}
      <text className="strong" x="2" y={base + 8}>true</text>
      <rect className="r11b-slot" x={LEFT} y={base + 2} width={WIDE} height="8" />
      {bands.map((band, i) => {
        const [n, hit, p] = band;
        const width = length(n * gapOf(band) / total);
        const x = start;
        start += width;
        return width > 0 && <rect key={i} className={'r11b-piece ' + (p > hit / n ? 'r11b-over' : 'r11b-under')}
          x={x} y={base + 2} width={width} height="8" />;
      })}
      <text className="strong" x="128" y={base + 8} textAnchor="end">{say(wanted)}</text>
      <text className="strong" x="2" y={base + 20}>yours</text>
      <rect className="r11b-slot" x={LEFT} y={base + 14} width={WIDE} height="8" />
      {!Number.isNaN(got) && <rect className={'r11b-yours tone-' + tone(checks?.[selected])} x={LEFT} y={base + 14}
        width={length(got)} height="8" />}
      <text className={'mark tone-' + (checks ? tone(checks[selected]) : 'cool')} x="128" y={base + 20} textAnchor="end">
        {!checks ? 'cast it' : Number.isNaN(got) ? '?' : (got > top ? '» ' : '') + fit(got)}</text>
    </svg>
  </Frame>;
}

export const chain: Replay = {
  score: 'breaks are measured right.',
  // The spell again on each band by itself, where nothing is there to cancel.
  samples: cases => cases.flatMap(fixture => filled(fixture).map(band => [[band]])),
  explain(index, cases, checks) {
    const bands = filled(cases[index]);
    const wanted = Number(cases[index][1]);
    const problem = unusable(checks[index], value => !Number.isNaN(num(value)), 'a number');
    if (problem) return problem;
    const misses = bands.map(band => say(gapOf(band)));
    const truth = bands.length > 1
      ? 'The bands miss by ' + listed(misses) + '. Weighed by their reports, that comes to ' + say(wanted) + '.'
      : 'The one band misses by ' + misses[0] + ', so the error is ' + say(wanted) + '.';
    if (checks[index].ok) return truth + ' Your spell agrees.';
    const got = num(checks[index].value);
    return truth + ' Your spell says ' + say(got) + '.' + likeness(got, bands, wanted);
  },
  View: Chain,
};
