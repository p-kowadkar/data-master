import { Frame, Matrix, Tokens, answer, say, unusable } from '../../kit';
import type { Cell, Chip, Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

type Heads = Record<string, number[]>;
function read([[oath, states, heads], wanted]: Fixture) {
  const words = Object.keys(heads as Heads);
  // One row of scores for each written word: what the head makes of the state after it.
  const scores = (states as number[][]).map(state => words.map(word =>
    (heads as Heads)[word].reduce((sum, h, i) => sum + h * state[i], 0)));
  return { oath: oath as string[], words, scores, wanted: String(wanted) };
}
/** A string the spell returned. A float such as nan also arrives as text, but without Python's quotes. */
const isWord = (check?: WorkshopCheck) => typeof check?.value === 'string' && /^['"]/.test(check.actual ?? '');
const short = (text: string, limit = 12) => text.length > limit ? text.slice(0, limit - 1) + '…' : text;
/** A word in quotes, cut inside them so both marks stay. */
const quoted = (text: string) => '“' + short(text) + '”';

function ScoreTable(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { oath, words, scores } = read(cases[selected]);
  const check = checks?.[selected];
  const said = isWord(check) ? String(answer(check)) : undefined;
  const column = said === undefined ? -1 : words.indexOf(said);
  const last = oath.length - 1;
  const cells = scores.map((row, i) => {
    const high = Math.max(...row);
    const low = Math.min(...row);
    return row.map((score, j): Cell => {
      // The player's word is judged in the bottom row. A wrong one also lights up any older row it tops.
      const judged = j === column && (i === last || !check?.ok && score === high);
      return {
        text: say(score),
        tone: judged ? check?.ok ? 'good' : 'bad' : i === last ? 'warm' : 'dim',
        shade: .15 + .5 * (score - low) / (high - low || 1),
        mark: score === high,
      };
    });
  });
  const table = 'The LM head’s score table. ' + scores.map((row, i) => 'After word ' + (i + 1) + ', ' + oath[i]
    + (i === last ? ', the row that picks the next word' : '') + ': '
    + words.map((word, j) => word + ' ' + say(row[j])).join(', ') + '. Top is ' + words[row.indexOf(Math.max(...row))] + '.').join(' ')
    + (column >= 0 ? ' Your word is ' + said + '.' : '');

  // The empty place after the oath, filled with whatever the spell sent.
  const sent = said !== undefined ? short(said) || '“”' : check?.value === undefined ? '?' : short(check.actual ?? '?', 14);
  const next: Chip = check ? { text: sent, sub: 'yours', tone: check.ok ? 'good' : 'bad', mark: true }
    : { text: '?', sub: 'next', tone: 'dim' };
  const scroll = 'The oath so far: ' + oath.join(', ') + '. ' + (!check ? 'The next place is empty.'
    : said !== undefined ? 'Your spell adds ' + quoted(said) + '.'
      : check.value === undefined ? 'Your spell added nothing that can be shown.'
        : 'Your spell sent back ' + sent + ', which is not a word.');

  return <Frame {...props} label="Oaths" keys="Outlined: the top word in a row. The bottom row picks what comes next."
    detail={fixture => <>after {read(fixture).oath.join(' ')}</>}>
    <Matrix label={table}
      rows={oath.map((word, i) => i === last ? <>after {word}<br />next →</> : <>after {word}</>)}
      cols={words.map((word, j) => j === column ? <>{word}<br />yours</> : word)}
      cells={cells} />
    <div className="head-oath">
      <Tokens label={scroll} rows={[{ name: 'the oath',
        items: [...oath.map((word): Chip => ({ text: word, tone: 'plain' })), next] }]} />
    </div>
  </Frame>;
}

export const headScores: Replay = {
  score: 'next words are right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, () => isWord(check), 'a word from heads, as a string');
    if (problem) return problem;
    const { oath, words, scores, wanted } = read(cases[index]);
    const last = oath.length - 1;
    const truth = 'The state after the last word, “' + oath[last] + '”, scores “' + wanted + '” highest, at '
      + say(scores[last][words.indexOf(wanted)]) + '.';
    if (check.ok) return truth + ' Your spell said just that.';
    const said = String(check.value);
    const at = words.indexOf(said);
    if (at < 0) return truth + ' Yours said ' + quoted(said) + ', which is not a word in heads.';
    // An earlier row that ranks the same word first is predicting a place that is already filled.
    const old = scores.slice(0, last).findIndex(row => row[at] === Math.max(...row));
    return truth + ' Yours said “' + said + '”, which scores only ' + say(scores[last][at]) + ' there.'
      + (old >= 0 ? ' It tops the row after word ' + (old + 1) + ', but word ' + (old + 2) + ' is already written.' : '');
  },
  View: ScoreTable,
};
