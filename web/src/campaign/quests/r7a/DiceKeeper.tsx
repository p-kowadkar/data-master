import { Frame, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

const WORDS = ['fire', 'flood', 'wolves', 'frost', 'fog', 'calm'];
const word = (i: number) => WORDS[i] ?? 'token ' + i;
/** How many evenly spaced rolls show the die the player really built. */
const ROLLS = 16;
const rollAt = (k: number) => (k + .5) / ROLLS;
const LEFT = 5;
const WIDE = 120;

function read([args, wanted]: Fixture) {
  const [probs, topP, roll] = args as [number[], number, number];
  let mass = 0;
  let kept = 0;
  for (const p of probs) {
    mass += p;
    kept++;
    if (mass >= topP) break;
  }
  return { probs, topP, roll, kept, mass, wanted: wanted as number };
}

/** The token a roll lands on once the kept ones are stretched over 0 to 1. */
function truth(probs: number[], kept: number, mass: number, roll: number) {
  let total = 0;
  for (let i = 0; i < kept; i++) {
    total += probs[i];
    if (roll * mass < total) return i;
  }
  return kept - 1;
}

/** A token position, nothing at all, or something that is neither. */
type Drawn = number | 'none' | 'odd';
function drawn(check: WorkshopCheck, count: number): Drawn {
  const value = check.value;
  if (value === null) return 'none';
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < count ? value : 'odd';
}

const shade = (i: number) => 'r7a-c' + i % 4;
/** Whether a face is wide enough for this much text. */
const holds = (wide: number, text: string) => wide >= text.length * 3 + 1;
const called = (pick: Drawn) => pick === 'none' ? 'nothing' : pick === 'odd' ? 'no token' : word(pick);
function tally(picks: Drawn[], count: number) {
  const keys: Drawn[] = [...Array.from({ length: count }, (_, i) => i), 'none', 'odd'];
  return keys.map(key => ({ key, times: picks.filter(pick => pick === key).length }))
    .filter(entry => entry.times).map(entry => called(entry.key) + ' ' + entry.times + (entry.times === 1 ? ' time' : ' times'))
    .join(', ');
}

function Pips({ picks, y, name }: { picks: Drawn[]; y: number; name: string }) {
  return <g>
    <text className="r7a-start" x={LEFT} y={y + 5.6}>{name}</text>
    {picks.map((pick, k) => {
      const x = 27 + k * 6.15;
      return typeof pick === 'number'
        ? <rect key={k} className={'r7a-pip ' + shade(pick)} x={x} y={y} width="5.2" height="7.5" rx="1" />
        : <g key={k} className="r7a-lost">
          <rect x={x} y={y} width="5.2" height="7.5" rx="1" />
          <text x={x + 2.6} y={y + 5.6}>{pick === 'none' ? '×' : '?'}</text>
        </g>;
    })}
  </g>;
}

function Die(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const { probs, topP, roll, kept, mass, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const mine = check && !check.error ? drawn(check, probs.length) : undefined;
  // Every case sends the same number of sample rolls, in case order.
  const slice = painted?.slice(selected * ROLLS, (selected + 1) * ROLLS);
  const picks = slice?.length === ROLLS ? slice.map(entry => drawn(entry, probs.length)) : undefined;
  const right = Array.from({ length: ROLLS }, (_, k) => truth(probs, kept, mass, rollAt(k)));

  const before = (i: number) => probs.slice(0, i).reduce((sum, p) => sum + p, 0);
  const top = probs.map((p, i) => ({ x: LEFT + WIDE * before(i), w: WIDE * p }));
  const die = probs.slice(0, kept).map((p, i) => ({ x: LEFT + WIDE * before(i) / mass, w: WIDE * p / mass }));
  const at = LEFT + WIDE * roll;
  const edge = LEFT + WIDE * topP;
  const good = !!check?.ok;
  const reply = !check ? 'your die has not rolled' : mine === undefined ? 'your die gave no answer'
    : mine === 'none' ? 'your die: nothing' : mine === 'odd' ? 'your die: not a token'
      : 'your die: ' + word(mine) + (mine >= kept ? ', which was cut' : '');

  const label = 'Warnings from likeliest to rarest: ' + probs.map((p, i) => i + ' ' + word(i) + ' ' + say(p)).join(', ')
    + '. With top_p ' + say(topP) + ' the die keeps the first ' + kept + ', which hold ' + say(mass) + '. Roll ' + say(roll)
    + ' should draw ' + word(wanted) + '. ' + (!check ? 'Not cast yet.' : mine === undefined ? 'Your spell gave no answer.'
      : 'Your spell drew ' + called(mine) + '.')
    + ' Over ' + ROLLS + ' even rolls the die should draw ' + tally(right, probs.length) + '.'
    + (picks ? ' Yours draws ' + tally(picks, probs.length) + '.' : '');

  return <Frame {...props} label="Rolls" keys="Dim warnings were cut by top-p. The dashed box on the lower strip is where the roll should land."
    detail={([args]) => <>{(args[0] as number[]).map(say).join(' ')}<br />top_p {say(Number(args[1]))}<br />roll {say(Number(args[2]))}</>}>
    <svg className="r7a-die" viewBox={'0 0 130 ' + (picks ? 106 : 95)} role="img" aria-label={label}>
      {probs.map((p, i) => <g key={i} className={i < kept ? shade(i) : 'r7a-gone'}>
        <rect className="r7a-face" x={top[i].x} y="11" width={top[i].w} height="12" />
        {holds(top[i].w, i + ' ' + word(i)) ? <text x={top[i].x + top[i].w / 2} y="19">{i} {word(i)}</text>
          : top[i].w >= 5 && <text x={top[i].x + top[i].w / 2} y="19">{i}</text>}
        {top[i].w >= 11 && <text className="r7a-soft" x={top[i].x + top[i].w / 2} y="29">{say(p)}</text>}
      </g>)}
      <path className="r7a-edge" d={'M' + edge + ' 8V13.500M' + edge + ' 21V25'} />
      <text className="r7a-edge-name" x={Math.max(20, Math.min(110, edge))} y="6.500">top_p {say(topP)}</text>

      <text className="r7a-start" x={LEFT} y="36">the die: kept ones, stretched</text>
      <text className="r7a-roll-name" x={Math.max(16, Math.min(114, at))} y="43">roll {say(roll)}</text>
      {die.map((face, i) => <g key={i} className={shade(i)}>
        <rect className="r7a-face" x={face.x} y="49" width={face.w} height="13" />
        {holds(face.w, i + ' ' + word(i)) ? <text x={face.x + face.w / 2} y="57.500">{i} {word(i)}</text>
          : face.w >= 5 && <text x={face.x + face.w / 2} y="57.500">{i}</text>}
      </g>)}
      {die[wanted] && <rect className="r7a-goal" x={die[wanted].x + .8} y="49.800" width={Math.max(1, die[wanted].w - 1.6)} height="11.400" />}
      <path className="r7a-pointer" d={'M' + (at - 3) + ' 44.500h6L' + at + ' 49z'} />
      <path className="r7a-pointer-line" d={'M' + at + ' 49V52.500M' + at + ' 59.500V62'} />
      {typeof mine === 'number' && die[mine] &&
        <path className={good ? 'r7a-yes' : 'r7a-no'} d={'M' + (die[mine].x + die[mine].w / 2) + ' 63l3.500 4.500h-7z'} />}
      <text className={'r7a-reply' + (check ? good ? ' right' : ' missed' : '')} x="65" y="75">{reply}</text>

      <text className="r7a-start r7a-soft" x={LEFT} y="83">{ROLLS} even rolls, low to high</text>
      <Pips picks={right} y={85.5} name="needed" />
      {picks && <Pips picks={picks} y={95.5} name="yours" />}
    </svg>
  </Frame>;
}

export const dice: Replay = {
  score: 'rolls land right.',
  showcase: 1,
  samples: cases => cases.flatMap(([args]) => Array.from({ length: ROLLS }, (_, k) => [args[0], args[1], rollAt(k)])),
  explain(index, cases, checks) {
    const { probs, roll, kept, mass, wanted } = read(cases[index]);
    const check = checks[index];
    if (check.value !== null) {
      const problem = unusable(check, value => typeof value === 'number' && Number.isInteger(value), 'a token position, counting from 0');
      if (problem) return problem;
    }
    const names = Array.from({ length: kept }, (_, i) => word(i));
    const list = kept === 1 ? 'only ' + names[0] : names.slice(0, -1).join(', ') + ' and ' + names[kept - 1];
    const told = 'Top-p keeps ' + list + ', ' + say(mass) + ' of the chance. Stretched to fill 0 to 1, roll ' + say(roll)
      + ' lands in ' + word(wanted) + ', position ' + wanted + '.';
    if (check.ok) return told + ' Yours does.';
    const mine = drawn(check, probs.length);
    if (mine === 'none') return told + ' Your spell sent back None, so no warning rang.';
    if (mine === 'odd') return told + ' Yours sent ' + say(Number(check.value)) + ', and there is no such token.';
    return told + ' Yours drew ' + word(mine) + (mine >= kept ? ', which top-p had cut.' : '.');
  },
  View: Die,
};
