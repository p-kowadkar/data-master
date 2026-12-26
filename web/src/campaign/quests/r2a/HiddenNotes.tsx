import { answer, list, num, say, show, unusable } from '../../kit';
import type { Replay, ReplayProps } from '../../kit';
import type { Fixture } from '../../../workshop/exercises';
import { Board } from './Board';

const read = (fixture: Fixture) => {
  const [notes, hidden, guesses] = fixture[0] as [string[], number[], string[]];
  const [puzzle, key, loss] = fixture[1] as [string[], string[], number];
  return { notes, hidden, guesses, puzzle, key, loss };
};
const triple = (value: unknown): value is [unknown[], unknown[], unknown] =>
  Array.isArray(value) && value.length === 3 && Array.isArray(value[0]) && Array.isArray(value[1]);
const near = (a: number, b: number) => Math.abs(a - b) < 1e-7;
/** How many hidden notes her guesses got wrong. */
const misses = (guesses: string[], key: string[]) => guesses.filter((guess, j) => guess !== key[j]).length;
// A bell or a card holds two characters. Sentences get the whole value, so they never misquote it.
const glyph = (value: unknown) => typeof value === 'string' ? (value.length > 2 ? value[0] + '…' : value)
  : typeof value === 'number' && String(value).length <= 2 ? String(value) : '…';
const word = (value: unknown) => typeof value === 'string' && value.length > 0 && value.length <= 8 ? value : show(value, 12);
const row = (values: unknown[]) => values.length ? values.slice(0, 8).map(word).join(', ') + (values.length > 8 ? ' and more' : '') : 'nothing';
const same = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((value, i) => value === b[i]);
const bells = (hidden: number[]) => !hidden.length ? 'nothing to hide'
  : (hidden.length === 1 ? 'hide bell ' : 'hide bells ') + hidden.join(', ');

function Bell({ x, y, text, tone }: { x: number; y: number; text: string; tone: string }) {
  return <g className={'ml-bell ' + tone}>
    <path d={'M' + (x - 7) + ' ' + (y + 15) + 'C' + (x - 5) + ' ' + (y + 12) + ' ' + (x - 7) + ' ' + y + ' ' + x + ' ' + y
      + 'S' + (x + 5) + ' ' + (y + 12) + ' ' + (x + 7) + ' ' + (y + 15) + 'Z'} />
    <circle cx={x} cy={y + 17} r="1.6" />
    <text x={x} y={y + 11}>{text}</text>
  </g>;
}

function Chime(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { notes, hidden, guesses, puzzle, key, loss } = read(cases[selected]);
  const check = checks?.[selected];
  const got = answer(check);
  const sent = triple(got) ? got : undefined;
  const shown = list(sent?.[0]);
  const answers = list(sent?.[1]);
  const scored = num(sent?.[2]);
  const yours = !sent ? '?' : Number.isNaN(scored) ? show(sent[2], 10) : say(scored);
  const columns = Math.max(5, notes.length);
  const width = 26 + columns * 17 + 4;
  const x = (i: number) => 34 + i * 17;

  const label = 'Chime record ' + row(notes) + ', ' + bells(hidden) + ', counting from 0. She guesses ' + row(guesses) + '. '
    + (!check ? 'Cast to see your drill.' : sent ? 'Your puzzle reads ' + row(shown) + '. Your answer key reads ' + row(answers)
      + '. Your loss is ' + yours + ' and the true loss is ' + say(loss) + '.'
      : 'Your spell sent no puzzle, answer key and loss.');

  return <Board {...props} label="Records"
    keys="Gold rings mark the bells to hide. Red is a bell that reads wrong, or a guess that misses the hidden note."
    detail={fixture => <>{read(fixture).notes.join(' ')}<br />{bells(read(fixture).hidden)}
      <br />{read(fixture).guesses.length ? 'guesses ' + read(fixture).guesses.join(' ') : 'no guesses'}</>}
    verdict={(fixture, result) => {
      const wanted = read(fixture);
      const good = 'loss ' + say(wanted.loss);
      if (!result || result.ok) return (result ? 'Right, ' : 'Needs ') + good;
      const value = answer(result);
      if (result.error || value === undefined) return 'No answer';
      if (!triple(value)) return 'Sent ' + show(value, 12);
      if (!same(value[1], wanted.key)) return 'Key ' + (value[1].slice(0, 6).map(glyph).join(' ') || 'empty');
      return same(value[0], wanted.puzzle) ? 'Loss ' + show(value[2], 10) : 'Wrong puzzle';
    }}>
    <svg className="ml-chime" viewBox={'0 0 ' + width + ' 122'} role="img" aria-label={label}>
      <path className="ml-beam" d={'M26 3H' + (width - 4)} />
      <text className="ml-row-name" x="2" y="16">record</text>
      {notes.slice(0, 8).map((note, i) => <g key={i}>
        {hidden.includes(i) && <circle className="ml-to-hide" cx={x(i)} cy="14" r="10.5" />}
        <Bell x={x(i)} y={5} text={note} tone="plain" />
        <text className="ml-index" x={x(i)} y="31">{i}</text>
      </g>)}

      <text className="ml-row-name" x="2" y="46">puzzle</text>
      {notes.slice(0, 8).map((_, i) => i < shown.length
        ? <Bell key={i} x={x(i)} y={35} text={glyph(shown[i])}
          tone={shown[i] !== puzzle[i] ? 'missed' : puzzle[i] === '?' ? 'covered' : 'right'} />
        : <Bell key={i} x={x(i)} y={35} text="" tone="empty" />)}
      {shown.length > notes.length && <text className="ml-more" x={width - 4} y="58">+{shown.length - notes.length} extra</text>}

      <text className="ml-row-name" x="2" y="74">key</text>
      {Array.from({ length: Math.min(8, sent ? Math.max(answers.length, key.length) : key.length) }, (_, i) => {
        const tone = i >= answers.length ? 'empty' : answers[i] === key[i] ? 'right' : 'missed';
        return <g key={i} className={'ml-card ' + tone}>
          <rect x={x(i) - 7.5} y="61" width="15" height="17" rx="2" />
          <text x={x(i)} y="72.5">{i < answers.length ? glyph(answers[i]) : ''}</text>
          {i < hidden.length && <text className="ml-index" x={x(i)} y="85">bell {hidden[i]}</text>}
        </g>;
      })}
      {!hidden.length && !answers.length && <text className="ml-more ml-left" x="27" y="72">nothing to answer</text>}

      <text className="ml-row-name" x="2" y="101">guess</text>
      {guesses.slice(0, 8).map((guess, i) => <g key={i} className={'ml-card ' + (guess === key[i] ? 'right' : 'missed')}>
        <rect x={x(i) - 7.5} y="90" width="15" height="16" rx="7" />
        <text x={x(i)} y="101">{glyph(guess)}</text>
      </g>)}
      {!guesses.length && <text className="ml-more ml-left" x="27" y="101">nothing to guess</text>}

      <text className="ml-row-name" x="2" y="118">loss</text>
      {sent ? <text className={'ml-loss ' + (near(scored, loss) ? 'right' : 'missed')} x="34" y="118">yours {yours}, true {say(loss)}</text>
        : <text className="ml-loss" x="34" y="118">{check ? 'none sent' : 'not cast'}</text>}
    </svg>
  </Board>;
}

export const chime: Replay = {
  score: 'drills built right.',
  explain(index, cases, checks) {
    const { notes, hidden, guesses, puzzle, key, loss } = read(cases[index]);
    const problem = unusable(checks[index], triple, '[puzzle, answers, loss], two lists and a number');
    if (problem) return problem;
    const [shown, answers, sentLoss] = checks[index].value as [unknown[], unknown[], unknown];
    const wrong = misses(guesses, key);
    const missed = 'She missed ' + wrong + ' of the ' + hidden.length + ' hidden notes, so the loss is ' + say(loss);
    if (checks[index].ok) return hidden.length
      ? 'The puzzle hides ' + bells(hidden).slice(5) + ' and the key holds ' + row(key) + '. ' + missed + '.'
      : 'Nothing is hidden this time, so the puzzle is the whole record, the key is empty and the loss is 0.';
    if (same(shown, key) && same(answers, puzzle)) return 'You sent the answer key first and the puzzle second. Return [puzzle, answers, loss], in that order.';
    if (key.length && answers.includes('?')) return 'The answer key should read ' + row(key) + '. Yours reads ' + row(answers)
      + ', so she would be rewarded for saying “?” instead of the note.';
    if (shown.length !== notes.length) return 'The puzzle should read ' + row(puzzle) + ', one place for every bell. Yours reads ' + row(shown) + '.';
    const leak = hidden.find(i => shown[i] === notes[i]);
    if (leak !== undefined) return 'Bell ' + leak + ' is meant to be hidden, but your puzzle still shows ' + notes[leak] + '. She can just read the answer.';
    if (!same(shown, puzzle)) return 'The puzzle should read ' + row(puzzle) + '. Yours reads ' + row(shown) + '.';
    if (!same(answers, key)) return key.length
      ? 'The key should read ' + row(key) + ', in the order of hidden. Yours reads ' + row(answers) + '.'
      : 'Nothing is hidden, so the key should be empty. Yours reads ' + row(answers) + '.';
    const scored = num(sentLoss);
    if (Number.isNaN(scored)) return 'The puzzle and key are right, but your loss is ' + show(sentLoss, 20) + '. It should be the number ' + say(loss) + '.';
    if (!hidden.length) return 'Nothing is hidden, so there is nothing to get wrong: the loss is 0, not ' + say(scored) + '.';
    const why = near(scored, wrong) ? ' Yours is a count: divide it by the number of hidden notes.'
      : near(scored, guesses.filter((guess, j) => guess !== puzzle[hidden[j]]).length / hidden.length)
        ? ' Yours checks her guesses against the puzzle, where those notes are hidden.'
        : near(scored, 1 - loss) ? ' Yours is the share she got right, and a loss counts what she got wrong.'
        : near(scored, wrong / notes.length) ? ' Yours divides by the whole record, but only the hidden notes were guessed.'
          : ' Score guesses[j] against the note that guess was made for.';
    return 'The puzzle and key are right. ' + missed + ', not ' + say(scored) + '.' + why;
  },
  View: Chime,
};
