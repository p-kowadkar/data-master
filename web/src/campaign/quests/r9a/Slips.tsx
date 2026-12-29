import { say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { Stage, clip, listOf } from './shared';

// Two ranked lists of passages, joined where the same passage appears in both.

type Hits = [string, number][];
function read([args, wanted]: Fixture) {
  const [words, sense] = args as [Record<string, number>, Record<string, number>];
  const ranked = (hits: Record<string, number>): Hits => Object.entries(hits).sort((a, b) => b[1] - a[1]);
  return { byWords: ranked(words), bySense: ranked(sense), wanted: wanted as string[] };
}
const word = (value: unknown) => clip(typeof value === 'string' ? value : show(value, 9), 9);
const spoken = (names: unknown[]) => names.length
  ? names.slice(0, 3).map(word).join(', ') + (names.length > 3 ? ' and more' : '') : 'nothing';
/** The checker copies at most 64 entries back, so a list that long may have been longer. */
const CAP = 64;
const listed = (hits: Hits) => hits.map(([name, score], i) => (i + 1) + ', ' + name + ' ' + say(score)).join('; ');

function Slips(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { byWords, bySense, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = listOf(check);
  const picks = sent?.slice(0, 2) ?? [];
  const rows = Math.max(byWords.length, bySense.length);
  const y = (row: number) => 11 + row * 11;
  const mark = (name: string) => !check ? ''
    : picks.includes(name) ? wanted.includes(name) ? ' right' : ' wrong' : wanted.includes(name) ? ' owed' : '';
  const column = (hits: Hits, x: number) => hits.map(([name, score], row) => <g key={name} className={'r9a-chip' + mark(name)}>
    <rect x={x} y={y(row)} width="50" height="9" rx="2" />
    <text className="r9a-rank" x={x + 5} y={y(row) + 6.4}>{row + 1}</text>
    <text className="r9a-start" x={x + 10} y={y(row) + 6.4}>{name}</text>
    <text className="r9a-end" x={x + 47} y={y(row) + 6.4}>{say(score)}</text>
  </g>);
  const top = y(rows) + 2;
  const height = top + (!check ? 9 : check.ok ? 22 : 31);
  const label = 'Passages ranked by shared words: ' + listed(byWords) + '. Ranked by meaning: ' + listed(bySense) + '. '
    + (!check ? 'Not cast yet.'
      : (sent ? 'Your shortlist: ' + spoken(sent) + '.' : 'Your spell sent back no list of names.')
        + (check.ok ? '' : ' Needed: ' + wanted.join(', ') + '.'));

  return <Stage {...props} label="Riders"
    keys="A line joins one passage across both lists. Teal is a right pick, coral a wrong pick or a wrong place, dashed gold a passage you left out."
    detail={fixture => {
      const rider = read(fixture);
      return <>words: {rider.byWords[0][0]}<br />sense: {rider.bySense[0][0]}</>;
    }}
    verdict={(fixture, result) => {
      const need = read(fixture).wanted.join(', ');
      if (!result) return 'Needs ' + need;
      if (result.ok) return need;
      const mine = listOf(result);
      return mine ? 'Sent ' + clip(spoken(mine), 20) : 'No answer';
    }}>
    <svg className="r9a-slips" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
      <text className="r9a-start r9a-soft" x="3" y="7">words: keyword score</text>
      <text className="r9a-end r9a-soft" x="127" y="7">sense: similarity</text>
      {byWords.map(([name], row) => {
        const other = bySense.findIndex(([match]) => match === name);
        return other < 0 ? null
          : <path key={name} className={'r9a-join' + mark(name)} d={'M53 ' + (y(row) + 4.5) + 'L77 ' + (y(other) + 4.5)} />;
      })}
      {column(byWords, 3)}
      {column(bySense, 77)}
      {!check ? <text className="r9a-soft" x="65" y={top + 6}>cast to see your shortlist</text> : <g>
        <text className="r9a-start r9a-soft" x="3" y={top + 6}>your shortlist</text>
        {!sent ? <text className="r9a-reply missed" x="65" y={top + 17}>no list of names came back</text>
          : !sent.length ? <text className="r9a-reply missed" x="65" y={top + 17}>the list is empty</text>
            : picks.map((name, i) => <g key={i} className={'r9a-pick ' + (name === wanted[i] ? 'right' : 'wrong')}>
              <rect x={3 + i * 55} y={top + 9} width="50" height="11" rx="2" />
              <text x={28 + i * 55} y={top + 16.5}>{(i + 1) + '. ' + word(name)}</text>
            </g>)}
        {sent && sent.length > 2 && <text className="r9a-end r9a-reply missed" x="127" y={top + 17}>
          {sent.length < CAP ? '+' + (sent.length - 2) : 'more'}
        </text>}
        {!check.ok && <text className="r9a-start r9a-owed" x="3" y={top + 28}>needed: {wanted.join(', ')}</text>}
      </g>}
    </svg>
  </Stage>;
}

export const slips: Replay = {
  score: 'riders get the right shortlist.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, () => !!listOf(check), 'a list of two passage names');
    if (problem) return problem;
    const sent = listOf(check)!;
    const { byWords, bySense, wanted } = read(cases[index]);
    // Five decimals, because two of these totals can differ by less than 0.00001.
    const shares = (name: string) => {
      const places = [byWords, bySense].map(hits => hits.findIndex(([match]) => match === name)).filter(at => at >= 0);
      return places.map(at => '1/' + (61 + at)).join(' + ') + ' = '
        + places.reduce((total, at) => total + 1 / (61 + at), 0).toFixed(5);
    };
    const told = 'By rank, ' + wanted[0] + ' earns ' + shares(wanted[0]) + '. Next, ' + wanted[1] + ' earns '
      + shares(wanted[1]) + '. Those are the two best totals.';
    if (check.ok) return told + ' Your shortlist matches.';
    const names = [...byWords, ...bySense].map(([name]) => name);
    const stray = sent.findIndex(name => typeof name !== 'string' || !names.includes(name));
    if (stray >= 0) return told + ' Yours includes ' + show(sent[stray], 12) + ', which is not a passage here.';
    if (sent.length !== 2) {
      return told + ' Yours lists ' + (sent.length < CAP ? sent.length : CAP + ' or more')
        + ', and the shortlist holds exactly two.';
    }
    if (sent[0] === sent[1]) return told + ' Yours names one passage twice.';
    if (wanted.includes(sent[0] as string) && wanted.includes(sent[1] as string)) {
      return told + ' Yours has both, but the higher total goes first.';
    }
    return told + ' Yours says ' + sent[0] + ' then ' + sent[1] + '.';
  },
  View: Slips,
};
