import { answer, num, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Bird, Stage, clip, many } from './shared';

const NOTES = 8;

function read([[scores], wanted]: Fixture) {
  return { scores: scores as number[][], wanted: Number(wanted) };
}
/** The best score pair i has to beat, and where the rivals that reach it sit. */
function rivals(scores: number[][], i: number) {
  const pair = scores[i][i];
  const row = scores[i].filter((_, j) => j !== i);
  const column = scores.map(line => line[i]).filter((_, j) => j !== i);
  const best = Math.max(-Infinity, ...row, ...column);
  // A pair that is outscored is located by the higher scores, a tied one by the equal ones.
  const stops = (score: number) => best > pair ? score > pair : score === pair;
  const inRow = row.some(stops);
  const inColumn = column.some(stops);
  return { pair, best, clean: best < pair, where: inRow && inColumn ? 'row and column' : inRow ? 'row' : 'column' };
}
const cleanPairs = (scores: number[][]) => scores.map((_, i) => rivals(scores, i).clean);
const counted = (check?: WorkshopCheck) => num(answer(check));

function PairTable(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { scores, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const got = counted(check);
  const count = scores.length;
  const clean = cleanPairs(scores);
  const cell = Math.min(22, Math.floor(84 / count));
  const left = (130 - count * cell) / 2 + 6;
  const top = 18;
  const birds = top + count * cell + 27;
  const height = birds + 34;
  const notes = Number.isFinite(got) ? Math.max(0, Math.min(NOTES, Math.floor(got))) : 0;
  const columns = scores.map((_, c) => Math.max(...scores.map(row => row[c])));
  const claim = !check ? 'cast to hear your count'
    : Number.isNaN(got) ? 'your spell sent no count' : 'your spell counts ' + clip(say(got), 11);
  const found = clean.flatMap((is, i) => is ? [i + 1] : []);
  const label = 'Score table for ' + many(count, 'mural') + ' and ' + many(count, 'caption') + '. '
    + scores.map((row, i) => 'Row ' + (i + 1) + ': ' + row.map(say).join(', ')).join('. ') + '. '
    + (check ? 'Pairs that win cleanly: ' + (found.join(', ') || 'none') + '. ' : '')
    + (check ? claim.charAt(0).toUpperCase() + claim.slice(1) + '.' : 'Cast to see your count.');
  return <Stage {...props} label="Score tables"
    keys="A tick on a cell’s left marks the top of its row, one above marks the top of its column. After a cast, a teal box is a clean win and a dashed one is not."
    detail={([[table]]) => <>{(table as number[][]).map((row, i) => <span key={i}>{row.map(say).join(' ')}<br /></span>)}</>}
    verdict={(fixture, result) => {
      const owed = read(fixture).wanted;
      if (!result) return 'Needs ' + owed;
      if (result.ok) return 'Found ' + owed;
      return Number.isNaN(counted(result)) ? 'No answer' : 'Counts ' + clip(say(counted(result)), 8);
    }}>
    <svg className="r10a-pairs" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
      <text className="r10a-soft" x={left + count * cell / 2} y="6">captions</text>
      {scores.map((_, i) => <g key={i}>
        <text className="r10a-soft" x={left + (i + .5) * cell} y="14">{i + 1}</text>
        <text className="r10a-soft r10a-end" x={left - 4} y={top + (i + .5) * cell + 2}>mural {i + 1}</text>
      </g>)}
      {scores.flatMap((row, r) => row.map((score, c) => <g key={r + '.' + c} className="r10a-score">
        <rect x={left + c * cell} y={top + r * cell} width={cell} height={cell} />
        <text x={left + (c + .5) * cell} y={top + (r + .5) * cell + 2.4}>{clip(say(score), 4)}</text>
        {score === Math.max(...row) && <path className="r10a-tick" d={'M' + (left + c * cell + 4) + ' ' + (top + (r + .5) * cell - 3.5) + 'v7'} />}
        {score === columns[c] && <path className="r10a-tick" d={'M' + (left + (c + .5) * cell - 3.5) + ' ' + (top + r * cell + 4) + 'h7'} />}
      </g>))}
      {scores.map((_, i) => <rect key={i} className={'r10a-frame ' + (!check ? 'pair' : clean[i] ? 'right' : 'missed')}
        x={left + i * cell + .8} y={top + i * cell + .8} width={cell - 1.6} height={cell - 1.6} rx="2" />)}
      <text className="r10a-head" x="65" y={birds - 15}>{check ? 'who truly knows its caption' : 'the choir waits'}</text>
      {scores.map((_, i) => {
        const x = 65 + (i - (count - 1) / 2) * 26;
        return <g key={i}>
          <Bird x={x} y={birds} hue={check && clean[i] ? i : undefined} />
          <text className="r10a-soft" x={x} y={birds + 11}>{check ? (clean[i] ? 'sings' : 'silent') : 'pair ' + (i + 1)}</text>
        </g>;
      })}
      <text className={'r10a-claim ' + (!check ? '' : check.ok ? 'right' : 'missed')} x="65" y={birds + 21}>{claim}</text>
      {Array.from({ length: notes }, (_, i) => <g key={i} className={'r10a-note ' + (check?.ok ? 'right' : 'missed')}
        transform={'translate(' + (65 + (i - (notes - 1) / 2) * 11) + ' ' + (birds + 31) + ')'}>
        <ellipse cx="-1" cy="0" rx="2.3" ry="1.7" /><path d="M1.1-.3V-7.5l3 1.8" />
      </g>)}
      {wanted === 0 && check?.ok && <text className="r10a-soft" x="65" y={birds + 31}>no notes, as it should be</text>}
    </svg>
  </Stage>;
}

export const retrieval: Replay = {
  score: 'choirs are counted right.',
  // Three clean pairs, so a win shows every bird singing. A spell that passes here
  // opens on its first miss instead, which for the starter is the collapsed choir.
  showcase: 7,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => !Number.isNaN(num(value)), 'a count of pairs');
    if (problem) return problem;
    const { scores, wanted } = read(cases[index]);
    const count = scores.length;
    const clean = cleanPairs(scores);
    const found = clean.flatMap((is, i) => is ? [i + 1] : []);
    const truth = count === 1 ? 'The lone pair has no rivals, so the count is 1.'
      : !found.length ? 'No pair beats everything in its row and column, so the count is 0.'
        : found.length === count ? 'All ' + count + ' pairs beat their rows and columns.'
          : 'Only ' + (found.length === 1 ? 'pair ' + found[0] + ' wins' : 'pairs ' + found.join(', ') + ' win')
            + ' cleanly, so the count is ' + wanted + '.';
    if (check.ok) return truth + ' Your spell agrees.';
    const got = num(check.value);
    const said = ' Your spell counts ' + say(got) + '.';
    if (!Number.isInteger(got) || got < 0 || got > count) return truth + said + ' A count here is a whole number from 0 to ' + count + '.';
    const beaten = clean.indexOf(false);
    if (got > wanted && beaten >= 0) {
      const { pair, best, where } = rivals(scores, beaten);
      return truth + said + (best === pair
        ? ' Pair ' + (beaten + 1) + ' only ties: another ' + say(pair) + ' sits in its ' + where + ', and a tie is not a win.'
        : ' Pair ' + (beaten + 1) + ' is beaten in its ' + where + '.');
    }
    return truth + said + (got < wanted ? ' At least ' + many(wanted - got, 'winning pair') + ' went uncounted.' : '');
  },
  View: PairTable,
};
