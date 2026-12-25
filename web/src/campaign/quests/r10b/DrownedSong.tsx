import { num, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Stage, close, count, entries, short } from './Stage';

type Heard = [number, string, boolean];
type Pair = [number, string];
type Case = [[Heard[][]], Pair[]];
/** A time the spell chose, with whatever it wrote there. */
type Mine = [number, unknown];
const SPAN = 30;
function read(fixture: Fixture) {
  const [[windows], wanted] = fixture as Case;
  // Every word with the window it came from, in the order sung.
  const heard = windows.flatMap((part, window) => part.map(([at, word, sure]) => ({ window, at, word, sure })));
  return { windows, wanted, heard };
}
/** Any second item is kept, so a None or a number shows up as a wrong word. */
function pairs(check?: WorkshopCheck): Mine[] | undefined {
  const list = entries(check);
  return list?.every(item => Array.isArray(item) && item.length === 2 && !Number.isNaN(num(item[0])))
    ? list as Mine[] : undefined;
}
const same = (mine: Mine | undefined, goal: Pair | undefined) => !!mine && !!goal && close(mine[0], goal[0]) && mine[1] === goal[1];
const text = (word: unknown) => typeof word === 'string' ? word : show(word, 10);
const times = (list: Mine[]) => !list.length ? 'silence'
  : list.slice(0, 5).map(([time]) => short(say(time), 7)).join(', ') + (list.length > 5 ? ', …' : '');
const listing = (list: Mine[]) => list.length ? list.slice(0, 12).map(([time, word]) => say(time) + ' s ' + short(text(word), 10)).join(', ')
  + (list.length > 12 ? ' and more' : '') : 'nothing';
/** The same pairs, each used once, whatever their order. */
function shuffled(mine: Mine[], wanted: Pair[]) {
  const spare = mine.slice();
  return mine.length === wanted.length && wanted.every(goal => {
    const at = spare.findIndex(pair => same(pair, goal));
    if (at >= 0) spare.splice(at, 1);
    return at >= 0;
  });
}

const x = (into: number) => 17 + into * 109 / SPAN;
const anchor = (at: number) => at > 112 ? 'end' : at < 26 ? 'start' : 'middle';
/** Where a word of the spell's page is drawn: which window, how far along, and in which row under the line. */
type Spot = { window: number; left: number; word: string; good: boolean; row: number };

/** Words that would print over one another drop to a row of their own. */
function stack(spots: Spot[], windows: number) {
  const rows: [number, number][][][] = Array.from({ length: windows }, () => []);
  for (const spot of [...spots].sort((a, b) => a.left - b.left)) {
    const wide = spot.word.length * 4;
    const from = spot.left - (anchor(spot.left) === 'start' ? 0 : anchor(spot.left) === 'end' ? wide : wide / 2);
    const taken = rows[spot.window];
    let row = 0;
    while (taken[row]?.some(([a, b]) => from < b + 1.5 && from + wide > a - 1.5)) row++;
    (taken[row] ??= []).push([from, from + wide]);
    spot.row = row;
  }
  // Four rows are all a window shows. Beyond that the marker stays and the word is left to the label.
  return rows.map(taken => Math.max(1, Math.min(4, taken.length)));
}

/** The visual trace: a line for each window, the song above it and your page below. */
function Trace({ fixture, check }: { fixture: Fixture; check?: WorkshopCheck }) {
  const { windows, wanted, heard } = read(fixture);
  const mine = pairs(check);
  const end = windows.length * SPAN;
  const inside = ([time]: Mine) => time >= 0 && time < end;
  const off = mine ? mine.filter(pair => !inside(pair)).length : 0;
  const spots: Spot[] = (mine ?? []).slice(0, 24).flatMap((pair, i) => {
    if (!inside(pair)) return [];
    const window = Math.floor(pair[0] / SPAN);
    return [{ window, left: x(pair[0] - window * SPAN), word: short(text(pair[1]), 9), good: same(pair, wanted[i]), row: 0 }];
  });
  const rows = stack(spots, windows.length);
  const heights = rows.map(many => 43 + (many - 1) * 7);
  const lines = heights.map((_, i) => 16 + heights.slice(0, i).reduce((sum, height) => sum + height, 0));
  const label = 'The song in ' + count(windows.length, 'window') + ' of 30 seconds. Sung: ' + listing(wanted)
    + (wanted.some(([, word]) => word === '?') ? ', where ? marks a word drowned by a bell' : '') + '.'
    + (!check ? '' : mine ? ' Your page: ' + listing(mine) + '.' : ' Your spell sent no list of time and word pairs.')
    + (off ? ' ' + off + ' of yours fall outside the song.' : '');
  return <>
    <svg className="r10b-song" viewBox={'0 0 130 ' + (heights.reduce((sum, height) => sum + height, 0) + 1)} role="img" aria-label={label}>
      {windows.map((_, i) => <g key={i}>
        <text x="1" y={lines[i] + 2} style={{ textAnchor: 'start' }}>{i * SPAN} s</text>
        <path className="r10b-line" d={'M17 ' + lines[i] + 'H126'} />
        <path className="r10b-edge" d={'M17 ' + (lines[i] - 6) + 'v12M126 ' + (lines[i] - 6) + 'v12'} />
      </g>)}
      {heard.map(({ window, at, word, sure }, i) => {
        const left = x(at);
        const y = lines[window];
        return <g key={i}>
          {sure ? <path className="r10b-wave" d={'M' + (left - 4) + ' ' + (y - 2) + 'v4m2-6v8m2-10v12m2-9v6m2-5v4'} />
            : <path className="r10b-bell" transform={'translate(' + left + ' ' + y + ')'} d="M-5 4C-3 2-4-5 0-5S3 2 5 4ZM-1.5 5h3l-1.5 2z" />}
          <text className={'r10b-sung' + (sure ? '' : ' drowned')} x={left} y={y - 9} style={{ textAnchor: anchor(left) }}>
            {sure ? short(word, 9) : '?'}
          </text>
        </g>;
      })}
      {spots.map(({ window, left, word, good, row }, i) => <g key={i} className={good ? 'tone-good' : 'tone-bad'}>
        <path className="r10b-mark" d={'M' + left + ' ' + (lines[window] + 8) + 'l3.4 3.4-3.4 3.4-3.4-3.4z'} />
        {row < 4 && <text className="r10b-yours" x={left} y={lines[window] + 22 + row * 7} style={{ textAnchor: anchor(left) }}>{word}</text>}
      </g>)}
    </svg>
    {off > 0 && <p className="kit-note">{off} of yours {off === 1 ? 'falls' : 'fall'} outside the song.</p>}
  </>;
}

function DrownedSong(props: ReplayProps) {
  const { cases, checks, selected } = props;
  return <Stage {...props} label="Recordings"
    detail={fixture => {
      const { windows } = read(fixture);
      return <>{count(windows.length, 'window')}<br />
        {windows.map(part => part.map(([, word, sure]) => sure ? word : word + '?').join(' ') || '…').join(' / ')}</>;
    }}
    verdict={(fixture, result) => {
      const goal = read(fixture).wanted;
      if (!result) return 'Needs ' + times(goal);
      if (result.ok) return times(goal);
      if (result.value === null) return 'Sent None';
      const mine = pairs(result);
      if (!mine) return result.error ? 'No answer' : 'No pairs';
      return mine.length === goal.length && mine.every(([time], i) => close(time, goal[i][0])) ? 'Wrong words' : 'Sent ' + times(mine);
    }}
    keys="Above each line is the song, with a bell where a word was drowned. Below it is your page. On a card, seconds count from the song’s start and a word ending in ? was not heard for sure.">
    <Trace fixture={cases[selected]} check={checks?.[selected]} />
  </Stage>;
}

export const song: Replay = {
  score: 'pages timed right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, () => !!pairs(check), 'a list of [time, word] pairs');
    if (problem) return problem;
    const { wanted, heard } = read(cases[index]);
    const mine = pairs(check)!;
    // Where the word at this place in the song was heard: which window, and how far into it.
    const where = (i: number) => {
      const { window, at, word, sure } = heard[i];
      return (sure ? '“' + word + '”' : 'The drowned word') + ' is ' + say(at) + ' s into the window that starts at '
        + window * SPAN + ' s, so it was sung at ' + say(wanted[i][0]) + ' s.';
    };
    if (check.ok) return wanted.length ? where(wanted.length - 1) + ' Your whole page agrees.' : 'No word was heard, so the page stays empty.';
    if (mine.length !== wanted.length) {
      return 'The page should list ' + count(wanted.length, 'word') + ', drowned ones included. Yours lists '
        + (mine.length >= 64 ? 'at least ' : '') + mine.length + '.';
    }
    const moved = wanted.findIndex((pair, i) => !same(mine[i], pair));
    if (moved < 0) return 'Yours does not match the page that was wanted.';
    if (shuffled(mine, wanted)) {
      return 'Your page has the right words and times, but not in the order sung. Entry ' + (moved + 1) + ' should be “'
        + wanted[moved][1] + '” at ' + say(wanted[moved][0]) + ' s.';
    }
    const late = wanted.findIndex(([time], i) => !close(mine[i][0], time));
    if (late >= 0) {
      return where(late) + (mine[late][1] === wanted[late][1] ? ' Yours puts it at ' : ' Entry ' + (late + 1) + ' of your page is at ')
        + say(mine[late][0]) + ' s.';
    }
    const word = mine[moved][1];
    const said = ' Yours writes ' + (typeof word === 'string' ? '“' + short(word, 14) + '”' : show(word, 14)) + '.';
    return heard[moved].sure ? 'The word at ' + say(wanted[moved][0]) + ' s was heard clearly as “' + wanted[moved][1] + '”.' + said
      : 'A bell drowned the word at ' + say(wanted[moved][0]) + ' s, so the page should read “?”.' + said;
  },
  showcase: 1,
  View: DrownedSong,
};
