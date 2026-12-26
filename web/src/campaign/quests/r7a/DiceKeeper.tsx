import { Frame, Tokens, say, unusable } from '../../kit';
import { printed } from '../../replay';
import type { Chip, Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

const WORDS = ['fire', 'flood', 'wolves', 'frost', 'fog', 'calm'];
const word = (i: number) => WORDS[i] ?? 'token ' + i;
const LEFT = 5;
const WIDE = 120;

/** What top-p keeps, likeliest first, and what each roll should land on. */
function read([args, wanted]: Fixture) {
  const [probs, topP, rolls] = args as [number[], number, number[]];
  const ranked = probs.map((_, i) => i).sort((a, b) => probs[b] - probs[a]);
  const kept: number[] = [];
  let mass = 0;
  for (const i of ranked) {
    kept.push(i);
    mass += probs[i];
    if (mass >= topP) break;
  }
  return { probs, topP, rolls, kept, mass, wanted: wanted as number[] };
}
type Keeper = ReturnType<typeof read>;

/** The spell's picks. A set arrives as a list too, so the type name has to rule it out. */
const sentPicks = (check?: WorkshopCheck) =>
  Array.isArray(check?.value) && !check.actual?.startsWith('A value') ? check.value as unknown[] : undefined;
const position = (value: unknown, count: number) =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < count;
const called = (value: unknown, count: number) => position(value, count) ? word(value as number) : 'no warning';
const shade = (i: number) => 'r7a-c' + i % 4;
/** Whether a face is wide enough for this much text. */
const holds = (wide: number, text: string) => wide >= text.length * 3 + 1;
const listed = (names: string[]) => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];

function story({ kept, mass }: Keeper) {
  return 'Top-p keeps ' + (kept.length === 1 ? 'only ' : '') + listed(kept.map(word)) + ', ' + say(mass) + ' of the chance.';
}

function Die(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const keeper = read(cases[selected]);
  const { probs, topP, rolls, kept, mass, wanted } = keeper;
  const check = checks?.[selected];
  const sent = sentPicks(check);
  const wide = Math.min(30, WIDE / probs.length);
  const before = (k: number) => kept.slice(0, k).reduce((sum, i) => sum + probs[i], 0);
  const die = kept.map((i, k) => ({ i, x: LEFT + WIDE * before(k) / mass, w: WIDE * probs[i] / mass }));
  const good = !!check?.ok;
  const first = sent ? wanted.findIndex((pick, k) => sent[k] !== pick) : -1;
  const reply = !check ? 'your die has not rolled' : !sent ? 'no list of picks came back'
    : good ? 'every roll lands' : first >= 0 && first < sent.length ? 'roll ' + (first + 1) + ' picks wrong'
      : sent.length < wanted.length ? 'only ' + sent.length + ' of ' + wanted.length + ' rolls land' : 'more picks than rolls';

  const label = 'Warnings and their chances: ' + probs.map((p, i) => i + ' ' + word(i) + ' ' + say(p)).join(', ')
    + '. With top_p ' + say(topP) + ', ' + story(keeper) + ' The rolls ' + rolls.map(say).join(', ')
    + ' should pick ' + wanted.map(word).join(', ') + '. ' + (!check ? 'Not cast yet.' : !sent ? 'Your spell gave no list.'
      : 'Your spell picked ' + (sent.map(value => called(value, probs.length)).join(', ') || 'nothing') + '.');

  const chips = (values: unknown[], graded: boolean): Chip[] => values.map((value, k) => ({
    text: called(value, probs.length),
    tone: !graded ? 'cool' : value === wanted[k] ? 'good' : 'bad',
  }));

  return <Frame {...props} label="Rolls" keys="Dim warnings were cut by top-p. Each mark under the die is one roll."
    detail={([args]) => <>{(args[0] as number[]).map(say).join(' ')}<br />top_p {say(Number(args[1]))}<br />
      rolls {(args[2] as number[]).map(say).join(' ')}</>}>
    <svg className="r7a-die" viewBox="0 0 130 70" role="img" aria-label={label}>
      <text className="r7a-start" x={LEFT} y="7">as listed, top_p {say(topP)}</text>
      {probs.map((p, i) => {
        const x = LEFT + i * wide;
        const fits = holds(wide - 1, word(i));
        return <g key={i} className={kept.includes(i) ? shade(i) : 'r7a-gone'}>
          <rect className="r7a-face" x={x + .5} y="10" width={wide - 1} height="12" />
          <text x={x + wide / 2} y="18">{fits ? word(i) : i}</text>
          <text className="r7a-soft" x={x + wide / 2} y="28">{say(p)}</text>
        </g>;
      })}
      <text className="r7a-start" x={LEFT} y="37">die: kept, likeliest first</text>
      {die.map(face => <g key={face.i} className={shade(face.i)}>
        <rect className="r7a-face" x={face.x} y="40" width={face.w} height="13" />
        {holds(face.w, word(face.i)) ? <text x={face.x + face.w / 2} y="48.500">{word(face.i)}</text>
          : face.w >= 5 && <text x={face.x + face.w / 2} y="48.500">{face.i}</text>}
      </g>)}
      {rolls.map((roll, k) => {
        const x = LEFT + WIDE * roll;
        return <path key={k} className="r7a-pointer" d={'M' + x + ' 54l2 4h-4z'} />;
      })}
      <text className={'r7a-reply' + (check ? good ? ' right' : ' missed' : '')} x="65" y="67">{reply}</text>
    </svg>
    <Tokens label={'Needed picks: ' + wanted.map(word).join(', ') + '.'} rows={[
      { name: 'rolls', items: rolls.map((roll): Chip => ({ text: say(roll), tone: 'dim' })), empty: 'no rolls' },
      { name: 'needed', items: chips(wanted, false), empty: 'no rolls' },
      { name: 'yours', items: chips(sent ?? [], true), empty: check ? 'nothing' : 'not cast yet' },
    ]} />
  </Frame>;
}

export const dice: Replay = {
  score: 'sets of rolls land right.',
  showcase: 0,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, Array.isArray, 'a list of positions');
    if (problem) return problem;
    const sent = sentPicks(check);
    if (!sent) return 'Your spell sent back ' + printed(check) + '. Return the picked positions as a list, in order.';
    const keeper = read(cases[index]);
    const { probs, topP, rolls, kept, mass, wanted } = keeper;
    const told = story(keeper);
    if (check.ok) return told + ' The rolls then pick ' + wanted.map(word).join(', ') + '. Yours do.';
    const stray = sent.find(value => !position(value, probs.length));
    if (stray !== undefined) return told + ' Yours includes ' + printed({ ...check, actual: JSON.stringify(stray) }, 20) + ', which is not a position in probs.';
    const cut = sent.find(value => !kept.includes(value as number));
    if (cut !== undefined) return told + ' Yours picks ' + word(cut as number) + ', which was cut.';
    if (sent.length < rolls.length) {
      const last = kept[kept.length - 1];
      return told + ' There are ' + rolls.length + ' rolls, and only ' + sent.length + ' of yours ' + (sent.length === 1 ? 'lands.' : 'land.')
        + (!sent.includes(last) && wanted.includes(last) ? ' The total reaches ' + say(topP) + ' only with ' + word(last) + ', so that one stays on the die.'
          : mass < .999 ? ' The kept chances add to only ' + say(mass) + ' until you stretch them, so a roll above that lands on nothing.' : '');
    }
    if (sent.length > rolls.length) return told + ' There are only ' + rolls.length + ' rolls, and yours makes ' + sent.length + ' picks.';
    const at = wanted.findIndex((pick, k) => sent[k] !== pick);
    if (at < 0) return told + ' Yours does not match.';
    const from = kept.slice(0, kept.indexOf(wanted[at])).reduce((sum, i) => sum + probs[i], 0) / mass;
    return told + ' Once stretched to fill 0 to 1, ' + word(wanted[at]) + ' runs from ' + say(from) + ' to ' + say(from + probs[wanted[at]] / mass)
      + '. Roll ' + (at + 1) + ', ' + say(rolls[at]) + ', lands there, and yours picks ' + word(sent[at] as number) + '.';
  },
  View: Die,
};
