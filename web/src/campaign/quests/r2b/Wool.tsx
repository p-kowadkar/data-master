import { Frame, Tokens, answer, num, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

function read([[lamb, trails], wanted]: Fixture) {
  return { lamb: lamb as number[], trails: trails as number[][], wanted: Number(wanted) };
}
/** The trail a spell named, or -1 when it named none of them. */
function choice(check: WorkshopCheck | undefined, count: number) {
  const got = num(answer(check));
  return Number.isInteger(got) && got >= 0 && got < count ? got : -1;
}
/** Why the answer names no trail, or '' when it names one. */
function noTrail(check: WorkshopCheck, count: number) {
  return unusable(check, value => Number.isInteger(value), 'the index of a trail')
    || (choice(check, count) < 0 ? 'The trails are numbered 0 to ' + (count - 1) + ', and your spell sent back ' + show(check.value) + '.' : '');
}
const picture = (check: WorkshopCheck | undefined, picked: number) => !check ? ''
  : picked < 0 ? ' Your spell names no trail.' : ' Your spell picks trail ' + picked + '.';

/* Phase one: where the prints fell, and the strides between them. */

const strides = (prints: number[]) => prints.slice(1).map((print, i) => print - prints[i]);
const apartness = (lamb: number[], trail: number[]) => {
  const mine = strides(trail);
  return strides(lamb).reduce((total, step, i) => total + (step - mine[i]) ** 2, 0);
};
const spaced = (values: number[]) => values.map(say).join(', ');

function SnowField(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { lamb, trails, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const picked = choice(check, trails.length);
  const lanes = [lamb, ...trails];
  const longest = Math.max(1, ...lanes.map(prints => Math.abs(prints[prints.length - 1] - prints[0])));
  const at = (prints: number[], print: number) => +(37 + (print - prints[0]) / longest * 64).toFixed(2);
  const height = 6 + lanes.length * 22;
  const label = 'Snow trails, each drawn from its own first print. The lamb’s prints fell at ' + spaced(lamb)
    + ', strides ' + spaced(strides(lamb)) + '. ' + trails.map((trail, i) => 'Trail ' + i + ' fell at ' + spaced(trail)
      + ', strides ' + spaced(strides(trail))
      + (check ? ', stride difference ' + say(apartness(lamb, trail)) : '') + '.').join(' ')
    + picture(check, picked) + (check ? ' The closest strides are on trail ' + wanted + '.' : '');
  return <Frame {...props} label="Snow fields" keys="Small numbers are strides and “from” is the first print. A solid box is your pick, a dashed one the match you missed."
    detail={fixture => {
      const field = read(fixture);
      return <>lamb {field.lamb.join(' ')}<br />{field.trails.length} trails</>;
    }}>
    <svg className="r2b-snow" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
      <rect className="r2b-drift" x=".5" y=".5" width="129" height={height - 1} rx="3" />
      {lanes.map((prints, lane) => {
        const trail = lane - 1;
        const y = 17 + lane * 22;
        const mine = lane > 0 && trail === picked;
        const due = lane > 0 && !!check && trail === wanted;
        return <g key={lane}>
          {lane === 0 && <rect className="r2b-lamb-lane" x="2" y={y - 13} width="126" height="21" rx="2" />}
          {mine && <rect className={'r2b-pick ' + (check?.ok ? 'tone-good' : 'tone-bad')} x="2" y={y - 13} width="126" height="21" rx="2" />}
          {due && !mine && <rect className="r2b-wanted" x="2" y={y - 13} width="126" height="21" rx="2" />}
          <text className="r2b-start r2b-ink" x="4" y={y - 2}>{lane ? 'trail ' + trail : 'lamb'}</text>
          <text className="r2b-start r2b-ink r2b-small" x="4" y={y + 5}>from {say(prints[0])}</text>
          {prints.map((print, i) => <g key={i} className={'r2b-paw' + (lane ? '' : ' lamb')}
            transform={'translate(' + at(prints, print) + ' ' + (y + 2) + ')'}>
            <ellipse cx="0" cy="1" rx="2" ry="1.6" />
            <circle cx="-1.7" cy="-1.3" r=".8" /><circle cx="0" cy="-2" r=".8" /><circle cx="1.7" cy="-1.3" r=".8" />
          </g>)}
          {strides(prints).map((step, i) => <text key={i} className="r2b-ink r2b-small"
            x={(at(prints, prints[i]) + at(prints, prints[i + 1])) / 2} y={y - 4}>{say(step)}</text>)}
          {lane > 0 && check && <text className="r2b-end r2b-ink r2b-small" x="126" y={y + 4}>diff {say(apartness(lamb, prints))}</text>}
        </g>;
      })}
    </svg>
  </Frame>;
}

export const strideTrails: Replay = {
  score: 'trails are read right.',
  explain(index, cases, checks) {
    const { lamb, trails, wanted } = read(cases[index]);
    const check = checks[index];
    const problem = noTrail(check, trails.length);
    if (problem) return problem;
    const picked = choice(check, trails.length);
    const tell = (i: number) => 'strides ' + spaced(strides(trails[i])) + ' (difference ' + say(apartness(lamb, trails[i])) + ')';
    const truth = 'The lamb strides ' + spaced(strides(lamb)) + '. ';
    if (check.ok) return truth + 'Trail ' + wanted + ' ' + tell(wanted) + ', the closest match, and your spell chose it.';
    const tied = apartness(lamb, trails[picked]) === apartness(lamb, trails[wanted]);
    return truth + 'Your spell chose trail ' + picked + ', which ' + tell(picked) + '. Trail ' + wanted + ' ' + tell(wanted)
      + (tied ? ' and comes first, so it wins the tie.' : ', so it is the match.');
  },
  View: SnowField,
};

/* Phase two: counts of hops and lopes, drawn as arrows from one corner. */

const degrees = (vector: number[]) => Math.atan2(vector[1], vector[0]) * 180 / Math.PI;
const reach = (vector: number[]) => Math.hypot(vector[0], vector[1]);
const offBy = (a: number[], b: number[]) => Math.abs(degrees(a) - degrees(b));
const angle = (value: number) => say(Math.round(value * 10) / 10) + '°';
const long = (vector: number[]) => say(Math.round(reach(vector) * 10) / 10);
const pair = (vector: number[]) => '[' + vector.join(', ') + ']';
const EAST = 14;
const FOOT = 96;
const ARC = 56;

function Arrows(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { lamb, trails, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const picked = choice(check, trails.length);
  const scale = 82 / Math.max(1, ...lamb, ...trails.flat());
  const end = (vector: number[]) => [+(EAST + vector[0] * scale).toFixed(2), +(FOOT - vector[1] * scale).toFixed(2)];
  const onArc = (vector: number[], radius: number) => {
    const turn = degrees(vector) * Math.PI / 180;
    return [+(EAST + radius * Math.cos(turn)).toFixed(2), +(FOOT - radius * Math.sin(turn)).toFixed(2)];
  };
  const tone = (i: number) => i === picked ? (check?.ok ? 'tone-good' : 'tone-bad') : 'tone-cool';
  const arrow = (vector: number[], className: string, key: number | string) => {
    const [x, y] = end(vector);
    return <g key={key} className={'r2b-arrow ' + className}>
      <path d={'M' + EAST + ' ' + FOOT + 'L' + x + ' ' + y} />
      <path className="head" d="M0 0-5-2.4-5 2.4z" transform={'translate(' + x + ' ' + y + ') rotate(' + -degrees(vector) + ')'} />
    </g>;
  };
  // Trails that point nearly the same way take turns further out, so their numbers stay apart.
  const rank = trails.map((_, i) => i).sort((a, b) => degrees(trails[a]) - degrees(trails[b]));
  const label = 'Arrows from one corner, hops across and lopes up. The lamb ' + pair(lamb) + ' points ' + angle(degrees(lamb))
    + ' up from the hops axis, with length ' + long(lamb) + '. ' + trails.map((trail, i) => 'Trail ' + i + ' ' + pair(trail)
      + ' points ' + angle(offBy(lamb, trail)) + ' away from the lamb, with length ' + long(trail) + '.').join(' ')
    + picture(check, picked) + (check ? ' Trail ' + wanted + ' points closest to the lamb’s way.' : '');
  return <Frame {...props} label="Gaits" keys="Gold is the lamb. Dots on the curve show direction alone. After a cast, a ring marks the closest trail."
    detail={fixture => {
      const gait = read(fixture);
      return <>lamb {pair(gait.lamb)}<br />{gait.trails.length} trails</>;
    }}>
    <svg className="r2b-arrows" viewBox="0 0 130 108" role="img" aria-label={label}>
      <rect className="r2b-night" x=".5" y=".5" width="129" height="107" rx="3" />
      <path className="r2b-ground" d={'M' + EAST + ' 8V' + FOOT + 'H110'} />
      <text className="r2b-end" x="126" y={FOOT + 8}>hops →</text>
      <text className="r2b-start" x="4" y="8">lopes ↑</text>
      <path className="r2b-arc" d={'M' + (EAST + ARC) + ' ' + FOOT + 'A' + ARC + ' ' + ARC + ' 0 0 0 ' + EAST + ' ' + (FOOT - ARC)} />
      {trails.map((trail, i) => arrow(trail, tone(i), i))}
      {arrow(lamb, 'tone-warm lamb', 'lamb')}
      {[...trails.map((trail, i) => ({ vector: trail, name: String(i), kind: tone(i), far: 7 + rank.indexOf(i) % 2 * 7 })),
        { vector: lamb, name: 'lamb', kind: 'tone-warm', far: 24 }].map(({ vector, name, kind, far }) => {
        const [x, y] = onArc(vector, ARC);
        const [tx, ty] = onArc(vector, ARC + far);
        // The number sits just beside its ray, so a long arrow doesn't run through it.
        const turn = degrees(vector) * Math.PI / 180;
        const aside = name === 'lamb' ? 0 : 3.6;
        return <g key={name} className={'r2b-way ' + kind}>
          <path d={'M' + x + ' ' + y + 'L' + onArc(vector, ARC + far - 4).join(' ')} />
          <circle cx={x} cy={y} r="2" />
          <text x={tx - aside * Math.sin(turn)} y={ty + 2 - aside * Math.cos(turn)}>{name}</text>
        </g>;
      })}
    </svg>
    <Tokens label={'How far each trail points from the lamb’s way, and how long its arrow is. '
      + trails.map((trail, i) => 'Trail ' + i + ': ' + angle(offBy(lamb, trail)) + ' off, length ' + long(trail) + '.').join(' ')}
      rows={[{ items: trails.map((trail, i) => ({
        text: 'trail ' + i + ': ' + angle(offBy(lamb, trail)) + ' off', sub: pair(trail) + ' length ' + long(trail),
        tone: i === picked ? (check?.ok ? 'good' : 'bad') : 'cool', mark: !!check && i === wanted,
      })) }]} />
  </Frame>;
}

export const arrowGaits: Replay = {
  score: 'gaits are matched.',
  explain(index, cases, checks) {
    const { lamb, trails, wanted } = read(cases[index]);
    const check = checks[index];
    const problem = noTrail(check, trails.length);
    if (problem) return problem;
    const picked = choice(check, trails.length);
    const truth = 'Trail ' + wanted + ' points ' + angle(offBy(lamb, trails[wanted])) + ' from the lamb’s way, the closest of all.';
    if (check.ok) return truth + ' Your spell chose it, with a length of ' + long(trails[wanted]) + ' that did not matter.';
    return truth + ' Your spell chose trail ' + picked + ', ' + angle(offBy(lamb, trails[picked])) + ' off'
      + (reach(trails[picked]) > reach(trails[wanted])
        ? ', whose arrow is longer: ' + long(trails[picked]) + ' against ' + long(trails[wanted]) + '.' : '.');
  },
  View: Arrows,
};
