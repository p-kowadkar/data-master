import type scrolls from './scrolls.json';
import { Frame, Matrix, Note, answer, num, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import './style.css';

const sum = (list: number[]) => list.reduce((total, x) => total + x, 0);
const dot = (a: number[], b: number[]) => sum(a.map((x, i) => x * b[i]));
function softmax(scores: number[]) {
  const top = Math.max(...scores);
  const raw = scores.map(score => Math.exp(score - top));
  return raw.map(x => x / sum(raw));
}
const pct = (share: number) => share > 0 && share < .001 ? '<0.1%' : say(Math.round(share * 1000) / 10) + '%';
const split = (shares: number[]) => shares.map(pct).join(', ');
const nums = (list: number[]) => list.map(say).join(', ');
/** Two numbers as text, written out in full when rounding would make a wrong answer look right. */
const apart = (sent: number, wanted: number) =>
  say(sent) === say(wanted) && Math.abs(sent - wanted) > Math.max(1e-8, 1e-7 * Math.abs(wanted))
    ? [sent, wanted].map(x => String(+x.toPrecision(10)).replace('-', '−')) : [say(sent), say(wanted)];
const isNumber = (value: unknown) => !Number.isNaN(num(value));

/** The tower values are the last argument in both phases. */
const towerValues = ([args]: Fixture) => args[args.length - 1] as number[];
function loud(fixture: Fixture) {
  const [scores, values] = fixture[0] as [number[], number[]];
  return { scores, values, truth: softmax(scores) };
}
function wide(fixture: Fixture) {
  const [query, keys, values] = fixture[0] as [number[], number[][], number[]];
  const width = query.length;
  const dots = keys.map(key => dot(query, key));
  return { width, dots, values, truth: softmax(dots.map(score => score / Math.sqrt(width))) };
}

/** Stand-in values for the same signals: 1 on one tower and 0 on the rest, for each tower in turn,
 * then all zeros and an uneven mix to check that the shares hold whatever the values are. */
const standIns = (values: number[]) => [...values.map((_, tower) => values.map((__, i) => Number(i === tower))),
  values.map(() => 0), values.map((_, i) => 7 + 4 * i)];
const probes = (cases: Fixture[]) => cases.flatMap(fixture =>
  standIns(towerValues(fixture)).map(values => [...fixture[0].slice(0, -1), values]));

/** The share of the lamp each tower gets from the player's spell. A blend is linear in the values, so
 * the stand-in for a tower reads back its share. Undefined unless every reading fits those shares:
 * a spell such as max(values) picks by value and has no beam of its own. */
function beam({ cases, checks, painted }: Pick<ReplayProps, 'cases' | 'checks' | 'painted'>, selected: number) {
  if (!checks || !painted) return undefined;
  const from = sum(cases.slice(0, selected).map(fixture => standIns(towerValues(fixture)).length));
  const values = towerValues(cases[selected]);
  const got = (i: number) => num(painted[from + i]?.value);
  const shares = values.map((_, tower) => got(tower));
  if (!shares.every(share => share >= -1e-9 && share <= 1 + 1e-9)) return undefined;
  const fits = (mix: number[], read: number) => Math.abs(dot(shares, mix) - read) <= 1e-6 * Math.max(1, Math.abs(read));
  return fits(values, num(checks[selected]?.value))
    && standIns(values).slice(values.length).every((mix, i) => fits(mix, got(values.length + i))) ? shares : undefined;
}

/** What to say under a picture when the player's beam is odd or cannot be drawn. */
function BeamNote({ shares, lost }: { shares?: number[]; lost: boolean }) {
  if (lost) return <Note>Your spell doesn’t mix the values in fixed shares from 0% to 100%, so there is no beam to draw.</Note>;
  return shares && Math.abs(sum(shares) - 1) > 1e-6
    ? <Note>Your beam adds up to {pct(sum(shares))}. The lamp has exactly 100% to give.</Note> : null;
}

/** The lamp's reading at the foot of a drawing, on two lines when one would be too long. */
function Reading({ check, reads, needs }: { check?: WorkshopCheck; reads: string; needs: string }) {
  const sent = num(answer(check));
  const shown = Number.isNaN(sent) ? '?' : Math.abs(sent) >= 1e12 ? sent.toExponential(3).replace(/-/g, '−') : reads;
  const first = check ? 'lamp reads ' + shown : 'the lamp is waiting';
  const second = check && !check.ok ? 'needs ' + needs : '';
  const long = !!second && first.length + second.length > 28;
  return <text className={'r4b-read' + (check ? check.ok ? ' right' : ' missed' : '')} x="65" y={long ? 112.5 : 115}>
    {first}{second && (long ? <tspan x="65" dy="7.5">{second}</tspan> : ', ' + second)}
  </text>;
}

/** Side view: the lamp on its rock, shining across the water at each signal tower. */
function Lighthouse(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const { scores, values, truth } = loud(cases[selected]);
  const wanted = Number(cases[selected][1]);
  const check = checks?.[selected];
  const shares = beam(props, selected);
  const lost = !!painted && !!check && !check.error && !shares;
  const sent = num(answer(check));
  const [reads, needs] = apart(sent, wanted);
  const at = (i: number) => 6 + (i + .5) * 96 / scores.length;
  const half = Math.min(14, 42 / scores.length);
  const wedge = (i: number, share: number) => {
    const spread = Math.max(.5, share * half);
    return 'M20 52L80 ' + (at(i) - spread) + 'V' + (at(i) + spread) + 'Z';
  };
  const label = 'A lighthouse facing ' + scores.length + ' signal towers. '
    + scores.map((score, i) => 'Tower ' + (i + 1) + ' has score ' + say(score) + ' and value ' + say(values[i]) + '.').join(' ')
    + ' The true beam splits ' + split(truth) + ', and the lamp should read ' + say(wanted) + '.'
    + (shares ? ' Your beam splits ' + split(shares) + '.' : lost ? ' Your answer draws no beam.' : '')
    + (check ? ' Your lamp reads ' + (Number.isNaN(sent) ? 'no number' : reads) + '.' : ' Your lamp has not been cast yet.');
  return <Frame {...props} label="Signals" keys="Gold is your beam. The dashed outline is where the light should fall."
    detail={fixture => <>scores {nums(loud(fixture).scores)}<br />values {nums(loud(fixture).values)}</>}>
    <svg className="r4b-coast" viewBox="0 0 130 123" role="img" aria-label={label}>
      <rect className="r4b-night" x=".5" y=".5" width="129" height="122" rx="4" />
      <path className="r4b-wave" d="M32 103q5-3 10 0t10 0 10 0M76 106q5-3 10 0t10 0 10 0" />
      {scores.map((_, i) => <g key={i}>
        {shares && shares[i] >= .005
          ? <path className="r4b-ray" d={wedge(i, shares[i])} opacity={.3 + .65 * Math.min(1, shares[i])} />
          : <path className={'r4b-thread' + (lost ? ' lost' : '')} d={'M20 52L80 ' + at(i)} />}
        {truth[i] >= .005 && <path className="r4b-trusted" d={wedge(i, truth[i])} />}
      </g>)}
      <path className="r4b-house" d="M7 107 11 57h10l4 50z" />
      <path className="r4b-band" d="M9.7 74h12.600l1 12h-14.600z" />
      <rect className={'r4b-lamp' + (check && !check.error ? ' lit' : '')} x="11" y="47" width="10" height="10" />
      <path className="r4b-band" d="M9 47 16 39l7 8z" />
      {scores.map((score, i) => <g key={i}>
        <path className="r4b-mast" d={'M83 ' + at(i) + 'v10'} />
        <circle className="r4b-signal" cx="83" cy={at(i)} r="3.2" />
        <text className="r4b-score" x="90" y={at(i) - 1}>score {say(score)}</text>
        <text className="r4b-value" x="90" y={at(i) + 7}>value {say(values[i])}</text>
        {shares && <text className="r4b-share" x="62" y={54 + (at(i) - 52) * .7}>{pct(shares[i])}</text>}
      </g>)}
      <Reading check={check} reads={reads} needs={needs} />
    </svg>
    <BeamNote shares={shares} lost={lost} />
  </Frame>;
}

/** A point of the fan of light: the lamp sits at (65, 100) and angles are in degrees. */
function spot(angle: number, radius: number) {
  const turn = angle * Math.PI / 180;
  return +(65 + radius * Math.cos(turn)).toFixed(2) + ' ' + +(100 - radius * Math.sin(turn)).toFixed(2);
}
/** The 120 degrees of fog, shared out from left to right. */
function fan(shares: number[]) {
  const whole = Math.max(1, sum(shares));
  return shares.map((share, i) => {
    const from = 150 - 120 * sum(shares.slice(0, i)) / whole;
    return { share, from, to: from - 120 * share / whole };
  });
}

/** Seen from above: the beam's slices in the fog, inside a rim that shows the trusted split. */
function Fog(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const { width, dots, values, truth } = wide(cases[selected]);
  const wanted = Number(cases[selected][1]);
  const check = checks?.[selected];
  const shares = beam(props, selected);
  const lost = !!painted && !!check && !check.error && !shares;
  const sent = num(answer(check));
  const [reads, needs] = apart(sent, wanted);
  const towers = dots.map((score, i) => 'Tower ' + (i + 1) + ': dot product ' + say(score) + ', value ' + say(values[i])
    + (shares ? ', your share ' + pct(shares[i]) : '') + ', needed share ' + pct(truth[i]) + '.').join(' ');
  const label = 'The lighthouse beam seen from above, with signals of width ' + width + '. '
    + (shares ? 'Your beam splits ' + split(shares) + '. ' : lost ? 'Your answer draws no beam. ' : 'The fog is dark. ')
    + 'The needed split on the rim is ' + split(truth) + '.'
    + (check ? ' Your lamp reads ' + (Number.isNaN(sent) ? 'no number' : reads) + ' and should read ' + needs + '.' : '');
  return <Frame {...props} label="Signals" keys="Inside is your beam. The coloured rim is the split the lamp needs."
    detail={fixture => <>width {wide(fixture).width}<br />dots {nums(wide(fixture).dots)}</>}>
    <svg className="r4b-fog" viewBox="0 18 130 105" role="img" aria-label={label}>
      <rect className="r4b-night" x=".5" y="18.5" width="129" height="104" rx="4" />
      {!shares && <path className={'r4b-thread' + (lost ? ' lost' : '')} d={'M65 100L' + spot(150, 62) + 'A62 62 0 0 1 ' + spot(30, 62) + 'Z'} />}
      {shares && fan(shares).map((slice, i) => slice.share > .002 && <path key={i} className={'r4b-slice r4b-c' + i % 4}
        d={'M65 100L' + spot(slice.from, 62) + 'A62 62 0 0 1 ' + spot(slice.to, 62) + 'Z'} />)}
      {fan(truth).map((slice, i) => slice.share > .002 && <path key={i} className={'r4b-rim r4b-c' + i % 4}
        d={'M' + spot(slice.from - .4, 69) + 'A69 69 0 0 1 ' + spot(Math.min(slice.from - .5, slice.to + .4), 69)} />)}
      {shares && fan(shares).map((slice, i) => slice.share >= .14 && <text key={i} className="r4b-share"
        x={spot((slice.from + slice.to) / 2, 42).split(' ')[0]} y={spot((slice.from + slice.to) / 2, 42).split(' ')[1]}>
        T{i + 1}
      </text>)}
      <circle className={'r4b-lamp' + (check && !check.error ? ' lit' : '')} cx="65" cy="100" r="5" />
      <text className="r4b-width" x="6" y="28">width {width}</text>
      <Reading check={check} reads={reads} needs={needs} />
    </svg>
    <Matrix label={'Each tower’s dot product, value and share of the beam. ' + towers}
      rows={dots.map((_, i) => <><i className={'r4b-swatch r4b-c' + i % 4} />T{i + 1}</>)}
      cols={['dot', 'value', 'yours', 'needed']}
      cells={dots.map((score, i) => [
        { text: say(score), tone: 'dim', shade: .2 },
        { text: say(values[i]), tone: 'dim', shade: .2 },
        shares ? { text: pct(shares[i]), tone: Math.abs(shares[i] - truth[i]) < 1e-6 ? 'good' : 'bad', shade: .55 }
          : { text: check ? '?' : '·', tone: 'dim', shade: .2 },
        { text: pct(truth[i]), tone: 'dim', shade: .2 },
      ])} />
    <BeamNote shares={shares} lost={lost} />
  </Frame>;
}

export default {
  '4.4a': {
    score: 'signals read right.',
    samples: probes,
    explain(index, cases, checks, painted) {
      const problem = unusable(checks[index], isNumber, 'one number, the blended value');
      if (problem) return problem;
      const { scores, truth } = loud(cases[index]);
      const [sent, needed] = apart(num(checks[index].value), Number(cases[index][1]));
      const told = 'Scores ' + nums(scores) + ' give the towers ' + split(truth) + ' of the beam, so the lamp should read ' + needed + '.';
      if (checks[index].ok) return told + ' Yours does.';
      const shares = beam({ cases, checks, painted }, index);
      return told + ' Yours reads ' + sent + (shares ? ', with a beam split ' + split(shares) + '.'
        : '.');
    },
    View: Lighthouse,
  },
  '4.4': {
    score: 'signals read right.',
    samples: probes,
    showcase: 1,
    explain(index, cases, checks, painted) {
      const problem = unusable(checks[index], isNumber, 'one number, the blended value');
      if (problem) return problem;
      const { width, dots, truth } = wide(cases[index]);
      const [sent, needed] = apart(num(checks[index].value), Number(cases[index][1]));
      const told = 'At width ' + width + ', the dot products ' + nums(dots) + ' are divided by ' + say(Math.sqrt(width))
        + ', giving a beam split ' + split(truth) + ' and a reading of ' + needed + '.';
      if (checks[index].ok) return told + ' Yours matches.';
      const shares = beam({ cases, checks, painted }, index);
      return told + ' Yours reads ' + sent + (shares ? ', with a beam split ' + split(shares) + '.'
        : '.');
    },
    View: Fog,
  },
} satisfies Record<keyof typeof scrolls, Replay>;
