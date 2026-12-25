import { show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Layout, clip } from './shared';

type Report = [string, number, string];
function read([[reports], wanted]: Fixture) {
  const all = reports as Report[];
  const piers = [...new Set(all.map(([pier]) => pier))];
  const top = (pier: string) => Math.max(...all.filter(report => report[0] === pier).map(report => report[1]));
  return { reports: all, piers, top, wanted: wanted as Record<string, string> };
}
/** The dictionary a spell sent, or undefined when it sent something else. */
const chart = (check?: WorkshopCheck) => typeof check?.value === 'object' && check.value !== null
  && !Array.isArray(check.value) && check.actual?.startsWith('{') ? check.value as Record<string, unknown> : undefined;
const has = (record: object, key: string) => Object.prototype.hasOwnProperty.call(record, key);
const reading = (entry: unknown, limit: number) => typeof entry === 'string' ? clip(entry, limit) : show(entry, limit);

function LastFerry(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { reports, piers, top, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const mine = chart(check);
  const wide = 86 / Math.max(2, piers.length);
  const left = 12 + (86 - wide * piers.length) / 2;
  const middle = (i: number) => left + wide * (i + .5);
  const size = piers.length > 2 ? 5 : 6.8;
  const foot = 12 + reports.length * 14;
  const entry = (pier: string) => {
    if (!check) return { text: '?', tone: 'dim' };
    if (!mine) return { text: 'no chart', tone: 'bad' };
    if (!has(mine, pier)) return { text: 'missing', tone: 'bad' };
    return { text: reading(mine[pier], 8), tone: mine[pier] === wanted[pier] ? 'good' : 'bad' };
  };
  const label = 'Replies in the order they arrived: '
    + reports.map(([pier, rev, state], i) => (i + 1) + ', ' + pier + ' revision ' + rev + ' ' + state).join('; ') + '. '
    + (!check ? 'Your chart is empty.' : !mine ? 'Your spell sent back no chart.'
      : 'Your chart: ' + piers.map(pier => pier + ' ' + entry(pier).text).join(', ') + '.');
  return <Layout {...props} label="Tides" detail={fixture => <>{read(fixture).reports.map(([pier, rev]) => pier[0] + rev).join(' ')}</>}
    verdict={(_, result) => !result ? 'to chart' : result.ok ? 'right' : chart(result) ? 'off' : 'No chart'}
    keys={'Replies arrive top to bottom. r2 means revision 2.' + (check ? ' A pale border marks a pier’s highest revision.' : '')}>
    <svg className="ra1-art" viewBox={'0 0 100 ' + (foot + 29)} role="img" aria-label={label}>
      {piers.map((pier, i) => <text key={pier} x={middle(i)} y="7">{clip(pier, 7)}</text>)}
      {reports.map(([pier, rev, state], i) => {
        const x = middle(piers.indexOf(pier));
        const y = 11 + i * 14;
        return <g key={i}>
          <text x="6" y={y + 8.5}>{i + 1}</text>
          <path className="ra1-axis ra1-middle" d={'M12 ' + (y + 6) + 'H98'} />
          <g className={'ra1-report tone-cool' + (check && rev === top(pier) ? ' newest' : '')}>
            <rect x={x - wide / 2 + 1.5} y={y} width={wide - 3} height="12" rx="2.5" />
            <text x={x} y={y + 8.5} style={{ fontSize: size }}>r{rev} {state}</text>
          </g>
        </g>;
      })}
      <path className="ra1-axis" d={'M2 ' + (foot + 1) + 'H98'} />
      <text x="50" y={foot + 9}>your chart</text>
      {piers.map((pier, i) => {
        const { text, tone } = entry(pier);
        return <g key={pier} className={'ra1-entry tone-' + tone}>
          <rect x={middle(i) - wide / 2 + 1.5} y={foot + 12} width={wide - 3} height="15" rx="2.5" />
          <text x={middle(i)} y={foot + 22} style={{ fontSize: size, fill: tone === 'dim' ? '#e3e9ff' : undefined }}>{text}</text>
        </g>;
      })}
    </svg>
  </Layout>;
}

export const board: Replay = {
  score: 'charts are right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, () => !!chart(check), 'a dictionary from each pier to its state');
    if (problem) return problem;
    const { reports, piers, top, wanted } = read(cases[index]);
    const mine = chart(check)!;
    const summary = piers.map(pier => pier + ' ' + wanted[pier]).join(', ');
    if (check.ok) return 'By highest revision the chart reads ' + summary + '. Yours matches.';
    const off = piers.find(pier => !has(mine, pier) || mine[pier] !== wanted[pier]);
    if (off === undefined) {
      const extra = Object.keys(mine).find(key => !has(wanted, key));
      return 'The chart should read ' + summary + '. ' + (extra === undefined ? 'Yours differs.'
        : 'Yours also lists ' + show(extra, 14) + ', which no report names.');
    }
    const rev = top(off);
    const newest = reports.findIndex(report => report[0] === off && report[1] === rev);
    const lateOlder = reports.some((report, i) => i > newest && report[0] === off && report[1] < rev);
    const truth = wanted[off] === 'conflict' ? off + '’s revision ' + rev + ' reports disagree, so it must read conflict.'
      : off + '’s highest revision is ' + rev + ', which says ' + wanted[off]
        + (lateOlder ? ', however late an older reply lands.' : '.');
    return truth + (has(mine, off) ? ' Your chart says ' + show(mine[off], 14) + '.' : ' Your chart has no entry for it.');
  },
  View: LastFerry,
};
