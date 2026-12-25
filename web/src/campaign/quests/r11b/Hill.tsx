import { Frame, Tokens, answer, say, tone, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

type Letter = { green: number; total: number; gamma: number };
const read = ([[green, total, gamma]]: Fixture): Letter => ({ green: Number(green), total: Number(total), gamma: Number(gamma) });
const spreadOf = ({ total, gamma }: Letter) => Math.sqrt(total * gamma * (1 - gamma));
const scoreOf = (letter: Letter) => (letter.green - letter.gamma * letter.total) / spreadOf(letter);
const sealed = (letter: Letter) => scoreOf(letter) > 4;

const LENGTHS = [8, 32, 128, 512];
/** About the same share of green words in shorter and longer letters. */
const stretched = (letter: Letter) => LENGTHS.map(total =>
  ({ green: Math.round(letter.green / letter.total * total), total, gamma: letter.gamma }));
const called = (check?: WorkshopCheck) => check?.value === true ? 'True' : check?.value === false ? 'False' : '?';
const along = (share: number) => 8 + share * 114;

function Hill(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const letter = read(cases[selected]);
  const { green, total, gamma } = letter;
  const share = green / total;
  const spread = spreadOf(letter);
  const width = spread / total;
  const line = gamma + 4 * width;
  const others = stretched(letter);
  const replies = checks && painted?.slice(selected * LENGTHS.length, (selected + 1) * LENGTHS.length);
  const reply = answer(checks?.[selected]);
  const yours = reply === true ? 'Your spell says True.' : reply === false ? 'Your spell says False.'
    : 'Your spell gave no True or False.';
  // A long letter's seal line sits so close to chance that it would cut through the word.
  const crowded = line <= 1 && along(line) - along(gamma) < 10;
  // The letter's label goes on the side away from the hill, unless that runs off the drawing.
  const before = share >= gamma ? share > .78 : share >= .22;
  const hill = Array.from({ length: 241 }, (_, i) => {
    const height = Math.exp(-.5 * ((i / 240 - gamma) / width) ** 2);
    return 'L' + along(i / 240).toFixed(2) + ' ' + (62 - 38 * height).toFixed(2);
  }).join('');
  return <Frame {...props} label="Letters under the wax"
    detail={([args]) => <>{String(args[0])} green of {String(args[1])}<br />chance {String(args[2])}</>}
    keys="The hill is where unsealed letters of this length land. The chips run your spell on about the same share at other lengths.">
    <svg className="r11b-hill" viewBox="0 0 130 84" role="img" aria-label={green + ' green words of ' + total + ', chance rate '
      + gamma + '. Chance gives about ' + say(gamma * total) + ', with a spread of ' + say(spread) + '. '
      + (line > 1 ? 'The seal line is past 100 percent.' : 'The seal line is at ' + say(line * 100) + ' percent.')
      + ' This letter is at ' + say(share * 100) + ' percent.' + (checks ? ' ' + yours : '')}>
      <path className="r11b-area" d={'M8 62' + hill + 'L122 62Z'} />
      <path className="r11b-track" d="M8 62H122" />
      {line <= 1 ? <>
        <path className="r11b-seal" d={'M' + along(line) + ' 14V62'} />
        <text className="warn" x={Math.max(20, Math.min(110, along(line)))} y="11" textAnchor="middle">seal line</text>
      </> : <text className="warn" x="128" y="11" textAnchor="end">seal line past 100% →</text>}
      <text x={crowded ? along(line) - 2 : Math.max(18, Math.min(112, along(gamma)))} y="21"
        textAnchor={crowded ? 'end' : 'middle'}>chance</text>
      <path className="r11b-flag" d={'M' + along(share) + ' 31V62'} />
      <circle className="r11b-tip" cx={along(share)} cy="62" r="2.2" />
      <text className="strong" x={along(share) + (before ? -2 : 2)} y="35" textAnchor={before ? 'end' : 'start'}>
        letter {Math.round(share * 100)}%</text>
      <text x="8" y="69">0%</text>
      <text x="65" y="69" textAnchor="middle">{green} of {total} words green</text>
      <text x="122" y="69" textAnchor="end">100%</text>
      <text className={'mark tone-' + (checks ? tone(checks[selected]) : 'cool')} x="65" y="80" textAnchor="middle">
        {checks ? 'your verdict: ' + (reply === true ? 'sealed' : reply === false ? 'not proven' : '?') : 'cast to stamp it'}</text>
    </svg>
    {replies && <Tokens label={'About the same share of green at other lengths. Your spell says: ' + others.map((other, i) =>
      other.green + ' of ' + other.total + ', ' + called(replies[i])).join('. ') + '.'}
      rows={[{ name: 'About the same share, other lengths', items: others.map((other, i) => ({
        text: other.green + '/' + other.total,
        sub: called(replies[i]),
        tone: replies[i]?.value === sealed(other) ? 'good' : 'bad',
      })) }]} />}
  </Frame>;
}

export const hill: Replay = {
  score: 'seals are judged right.',
  samples: cases => cases.flatMap(fixture => stretched(read(fixture)).map(other => [other.green, other.total, other.gamma])),
  explain(index, cases, checks) {
    const letter = read(cases[index]);
    const problem = unusable(checks[index], value => typeof value === 'boolean', 'True or False');
    if (problem) return problem;
    const chance = letter.gamma * letter.total;
    const spread = spreadOf(letter);
    const score = scoreOf(letter);
    const place = score === 0 ? 'exactly that' : say(Math.abs(score)) + ' spreads ' + (score > 0 ? 'above' : 'below') + ' that';
    const ruling = sealed(letter) ? ', more than 4, so it counts as sealed.'
      : (score > 0 ? ', not more than 4' : '') + ', so no seal is proven.';
    const truth = 'Chance gives about ' + say(chance) + ' green of ' + letter.total + ', spread ' + say(spread) + '. '
      + letter.green + ' is ' + place + ruling
      + (letter.total - chance <= 4 * spread ? ' Even all ' + letter.total + ' green would not clear 4.' : '');
    return truth + (checks[index].ok ? ' Your spell agrees.'
      : ' Your spell says ' + (checks[index].value ? 'True' : 'False') + '.');
  },
  View: Hill,
};
