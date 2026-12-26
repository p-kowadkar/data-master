import { num, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, Tone } from '../../kit';
import { CaseCards } from '../../replay';
import { close, equals, fmt, plural, sentList, written } from './shared';

/** [score the mirror gave, words]. */
type Answer = [number, number];
type Pair = [Answer, Answer];

function read([args, wanted]: Fixture) {
  const [pairs] = args as [Pair[]];
  const rows = pairs.map(([good, bad]) => ({
    good, bad, point: good[0] > bad[0] ? 1 : good[0] === bad[0] ? .5 : 0, trap: good[1] < bad[1],
  }));
  const traps = rows.filter(row => row.trap);
  return {
    rows, wanted: wanted as [number, number | null], traps: traps.length,
    hits: rows.reduce((sum, row) => sum + row.point, 0), trapHits: traps.reduce((sum, row) => sum + row.point, 0),
  };
}
/** Each pair's share of the drawing's height. */
const ROW = 19;
const verdictOf = (point: number) => point === 1 ? 'right' : point ? 'a tie, half' : 'wrong';

/** Each pair as two answers facing each other, then the report the spell wrote about them. */
function Looking(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { rows, wanted, traps } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = sentList(check);
  const longest = Math.max(1, ...rows.flatMap(row => [row.good[1], row.bad[1]]));
  const length = (words: number) => Math.max(1.5, words / longest * 31);
  /** A count sits inside its bar, or just past the end of a bar too short to hold it. */
  const inset = (words: number) => length(words) > 14 ? 1.5 : length(words) + 1.5;
  const height = 12 + rows.length * ROW;
  const label = rows.map((row, i) => 'Pair ' + (i + 1) + (row.trap ? ', a trap' : '') + ': the chosen answer has ' + row.good[1]
    + ' words and scores ' + row.good[0] + ', the rejected one has ' + row.bad[1] + ' words and scores ' + row.bad[0]
    + ', so the mirror is ' + verdictOf(row.point) + '.').join(' ');
  const report = ['all pairs', 'trap pairs'].map((name, i) => {
    const want = wanted[i];
    const mine = sent?.[i];
    const right = want === null ? mine === null : equals(mine, want);
    const tone: Tone = !check ? 'cool' : sent && right ? 'good' : 'bad';
    const text = !sent || i >= sent.length ? '?' : mine === null ? 'None' : fmt(num(mine));
    return { name, want, value: num(mine), tone, text };
  });
  return <div className="replay">
    <figure>
      <svg className="r6a-mirror" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
        <text className="r6a-title" x="32" y="8">judges chose</text>
        <text className="r6a-title" x="98" y="8">judges refused</text>
        {rows.map((row, i) => {
          const picks = [row.good[0] >= row.bad[0], row.bad[0] >= row.good[0]];
          return <g key={i} transform={'translate(0 ' + (11 + i * ROW) + ')'}>
            {row.trap && <rect className="r6a-trap" x="1" y="0" width="128" height={ROW - 1} rx="3" />}
            <rect className="r6a-long good" x={53 - length(row.good[1])} y="4" width={length(row.good[1])} height="10" />
            <rect className="r6a-long" x="77" y="4" width={length(row.bad[1])} height="10" />
            <text className="r6a-words" x={53 - inset(row.good[1])} y="11.2" textAnchor="end">{row.good[1]}w</text>
            <text className="r6a-words" x={77 + inset(row.bad[1])} y="11.2">{row.bad[1]}w</text>
            {[0, 1].map(side => <g key={side} className={'r6a-score' + (picks[side] ? ' r6a-shine' : '')}>
              <circle cx={side ? 119 : 11} cy="9" r="6.6" />
              <text x={side ? 119 : 11} y="11.2">{(side ? row.bad : row.good)[0]}</text>
            </g>)}
            <text className={'r6a-mark tone-' + (row.point === 1 ? 'good' : row.point ? 'warm' : 'bad')} x="65" y={row.trap ? 9 : 11.6}>
              {row.point === 1 ? '✓' : row.point ? '½' : '✗'}
            </text>
            {row.trap && <text className="r6a-flag" x="65" y="15.4">trap</text>}
          </g>;
        })}
      </svg>
      <div className="kit-bars" role="group" aria-label={(sent ? 'Your report is ' + (sent.length ? written(sent, wanted) : 'an empty list') + '.'
        : check ? 'Your spell sent back no report.' : 'No report yet.') + (check && !check.ok
          ? ' The true report is ' + fmt(wanted[0]) + ' overall and ' + (wanted[1] === null ? 'None' : fmt(wanted[1])) + ' on trap pairs.' : '')}>
        {report.map(line => <div className="kit-bar" key={line.name}>
          <span className="kit-name">{line.name}</span>
          <span className="kit-track">
            {Number.isFinite(line.value) && <i className={'tone-' + line.tone} style={{ left: 0, width: Math.max(0, Math.min(1, line.value)) * 100 + '%' }} />}
            {check && line.want !== null && <b style={{ left: line.want * 100 + '%' }} />}
          </span>
          <span className="kit-value">{line.text}{check && !check.ok && <small>need {line.want === null ? 'None' : fmt(line.want)}</small>}</span>
        </div>)}
      </div>
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Mirrors" detail={fixture => {
        const item = read(fixture);
        return <small>{plural(item.rows.length, 'pair')}<br />{plural(item.traps, 'trap')}</small>;
      }} verdict={([, value], result) => {
        const [overall, trap] = value as [number, number | null];
        const text = fmt(overall) + ', ' + (trap === null ? 'None' : fmt(trap));
        return !result ? 'Needs a report' : result.ok ? text : result.error ? 'No answer' : 'Wrong report';
      }} />
      {props.select && <p className="replay-key">Bars are word counts, discs are the mirror’s scores, and a gold ring is its pick.
        {traps ? ' Shaded rows are traps: the judges chose the shorter answer.' : ' No row here is a trap.'}</p>}
    </div>
  </div>;
}

export const mirror: Replay = {
  score: 'mirrors are reported honestly.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { rows, wanted, traps, hits, trapHits } = read(cases[index]);
    const problem = unusable(check, () => !!sentList(check), 'the list [overall, trap]');
    if (problem) return problem;
    const [overall, trap] = wanted;
    const all = rows.length;
    if (check.ok) {
      return trap === null ? 'Overall the mirror scores ' + fmt(overall) + '. The judges never chose the shorter answer here, so trap is None.'
        : 'The mirror scores ' + fmt(overall) + ' overall and ' + fmt(trap) + ' on the ' + plural(traps, 'trap pair')
          + (trap < overall ? ', a weakness the average alone would hide.'
            : trap > overall ? ', better than its average even where length points the wrong way.' : ', the same as its average.');
    }
    const truth = 'The true report is ' + fmt(overall) + ' overall (' + fmt(hits) + ' of ' + all + ') and '
      + (trap === null ? 'None for traps, since there are none.' : fmt(trap) + ' on traps (' + fmt(trapHits) + ' of ' + traps + ').');
    const sent = sentList(check)!;
    if (sent.length !== 2) return truth + ' Yours has ' + sent.length + (sent.length === 1 ? ' entry' : ' entries') + ', not two.';
    const mine = num(sent[1]);
    const diluted = trap !== null && traps < all && !Number.isNaN(mine) && close(mine, trapHits / all) && !close(mine, trap);
    const overallRight = equals(sent[0], overall);
    const trapRight = trap === null ? sent[1] === null : equals(sent[1], trap);
    const fault = diluted ? '. That second number is the ' + fmt(trapHits) + ' trap ' + (trapHits === 1 ? 'point' : 'points') + ' divided by all ' + all + ' pairs.'
      : trap === null && sent[1] === 0 ? ', but nothing was measured, so 0 would report a failure that never happened.'
        : !overallRight && !trapRight ? ', so both numbers are off.'
          : !overallRight ? ', so the overall score is off.' : !trapRight ? ', so the trap score is off.' : '.';
    return truth + ' Yours says ' + written(sent, wanted) + fault;
  },
  View: Looking,
};
