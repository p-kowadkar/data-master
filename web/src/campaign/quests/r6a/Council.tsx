import { Bars, Frame, Note, num, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, Tone } from '../../kit';
import { equals, plural, sentList, written } from './shared';

type Vote = [string, string, number];

function read([args, wanted]: Fixture) {
  const [votes] = args as [Vote[]];
  return {
    votes, wanted: wanted as [number, number, number],
    left: votes.filter(vote => vote[2] === 0).length,
    right: votes.filter(vote => vote[2] === 1).length,
    ties: votes.filter(vote => vote[2] < 0).length,
  };
}
const spoken = (votes: Vote[]) => votes.map((vote, i) => 'Vote ' + (i + 1) + ': left ' + vote[0] + ', right ' + vote[1] + ', '
  + (vote[2] < 0 ? 'a tie' : 'picks the ' + (vote[2] ? 'right' : 'left') + ' seat, which holds ' + vote[vote[2] as 0 | 1]) + '.').join(' ');

/** The council's two seats vote by vote, then each answer's tally against the true one. */
function Ballots(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { votes, wanted, left, right, ties } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = sentList(check);
  const row = 16;
  const height = 16 + Math.max(1, votes.length) * row;
  const tone = (i: number): Tone => !check ? 'cool' : equals(sent?.[i], wanted[i]) ? 'good' : 'bad';
  const names = ['A wins', 'B wins', 'ties'];
  return <Frame {...props} label="Sittings"
    keys="Gold marks the seat picked. Pale marks on the bars are the true tallies."
    detail={([args]) => <>{plural((args[0] as Vote[]).length, 'vote')}<br />
      {(args[0] as Vote[]).map(vote => vote[2] < 0 ? '=' : vote[2] ? 'R' : 'L').join(' ')}</>}>
    <svg className="r6a-council" viewBox={'0 0 130 ' + height} role="img"
      aria-label={votes.length ? spoken(votes) : 'The council cast no votes.'}>
      <text className="r6a-title" x="36" y="10">left seat</text>
      <text className="r6a-title" x="94" y="10">right seat</text>
      {votes.map((vote, i) => <g key={i} transform={'translate(0 ' + (14 + i * row) + ')'}>
        {[0, 1].map(seat => <g key={seat} className={'r6a-seat' + (vote[2] === seat ? ' r6a-picked' : vote[2] < 0 ? ' r6a-tied' : '')}>
          <rect x={seat ? 74 : 16} y="1" width="40" height="13" rx="3" />
          <text x={seat ? 94 : 36} y="10">{vote[seat as 0 | 1]}</text>
        </g>)}
        {vote[2] < 0 ? <text className="r6a-between" x="65" y="10">tie</text>
          : <path className="r6a-toward" d={vote[2] ? 'M69 7.5l-7 -4v8z' : 'M61 7.5l7 -4v8z'} />}
        <text className="r6a-count" x="8" y="10">{i + 1}</text>
      </g>)}
      {!votes.length && <text className="r6a-title" x="65" y="26">no votes</text>}
    </svg>
    <Bars max={Math.max(1, votes.length)} label={'True tallies: ' + wanted.map((value, i) => names[i] + ' ' + value).join(', ') + '. '
      + (sent ? 'Yours: ' + (sent.length ? written(sent, wanted) : 'an empty list') + '.' : check ? 'Your spell sent back no list.' : 'Cast to see yours.')}
      rows={names.map((name, i) => ({ name, value: num(sent?.[i]), goal: check ? wanted[i] : undefined, tone: tone(i) }))} />
    <Note>Seats picked: left {left}, right {right}, neither {ties}.{check ? ' Answers chosen: A ' + wanted[0] + ', B ' + wanted[1] + '.' : ''}</Note>
  </Frame>;
}

export const council: Replay = {
  score: 'sittings are tallied right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { wanted, left, right, ties } = read(cases[index]);
    const problem = unusable(check, () => !!sentList(check), 'the list [A wins, B wins, ties]');
    if (problem) return problem;
    const sent = sentList(check)!;
    const truth = 'Counted by the answer in the picked seat, A wins ' + wanted[0] + ', B wins ' + wanted[1] + ' and ' + plural(wanted[2], 'vote') + ' tied.';
    if (check.ok) {
      return truth + (left + right ? ' The left seat was picked in ' + left + ' of ' + plural(left + right, 'decided vote') + ', a number to watch for order bias.'
        : ' No vote here went to either answer.');
    }
    if (sent.length !== 3) return truth + ' Yours has ' + sent.length + (sent.length === 1 ? ' entry' : ' entries') + ' instead of three.';
    const seats = [left, right, ties];
    const said = ' Yours says ' + written(sent, wanted);
    if (seats.every((value, i) => equals(sent[i], value))) return truth + said + ', which counts the seat picked, not the answer in it.';
    const lost = typeof sent[2] === 'number' && sent[2] < ties;
    const off = ['A’s count', 'B’s count', 'the tie count'][wanted.findIndex((value, i) => !equals(sent[i], value))];
    return truth + said + (lost ? ', with fewer ties than were cast.' : off ? ', so ' + off + ' is off.' : '.');
  },
  View: Ballots,
};
