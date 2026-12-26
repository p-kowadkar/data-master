import { Frame, Tokens, list, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

type Claim = [string, number, string];
type Line = [string, number, number | null];

function read([inputs, expected]: Fixture) {
  return { claims: inputs[0] as Claim[], day: Number(inputs[1]), log: inputs[2] as Line[], wanted: expected as boolean[] };
}

const said = (minutes: number | null) => minutes === null ? 'closed' : minutes + ' min';
const claimed = ([pier, minutes]: Claim) => pier + ', ' + minutes + ' min';
const rulings = (value: unknown) => Array.isArray(value) && value.every(item => typeof item === 'boolean');

/** What the log says about a claim, in one sentence. */
function evidence([pier, minutes]: Claim, day: number, log: Line[]) {
  const today = log.filter(line => line[0] === pier && line[1] === day);
  if (today.some(line => line[2] === minutes)) return 'the day ' + day + ' log shows exactly that';
  if (today.length) return today[0][2] === null ? 'the log says ' + pier + ' is closed on day ' + day
    : 'the day ' + day + ' log gives ' + pier + ' ' + said(today[0][2]);
  const older = log.find(line => line[0] === pier && line[2] === minutes);
  return older ? 'that figure is from day ' + older[1] + ', and the sailing day is ' + day
    : 'the log has nothing on ' + pier + ' for day ' + day;
}

function Office(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { claims, day, log, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const ruled = list(check?.value);
  const ruling = (i: number) => ruled[i] === true ? 'sail' : ruled[i] === false ? 'hold' : check ? 'no ruling' : 'waiting';
  const lines = log.map(([pier, date, minutes]) => pier + ' day ' + date + ' ' + said(minutes));

  return <Frame {...props} label="Claims" detail={([args]) => <>sailing day {String(args[1])}<br />
    {(args[0] as Claim[]).map((claim, i) => <span className="paper-line" key={i}>{claimed(claim)}</span>)}</>}
    keys="Gold log lines are from the sailing day. Each claim shows what the reviewer said and what your office ruled.">
    <Tokens label={'Sailing day ' + day + '. The log: ' + (lines.join('; ') || 'empty') + '.'} rows={[{
      name: 'the log · sailing day ' + day, empty: 'nothing is logged', items: log.map(([pier, date, minutes]) => ({
        text: pier + ' · ' + said(minutes), sub: 'day ' + date, tone: date === day ? 'warm' as const : 'dim' as const,
      })),
    }]} />
    <Tokens label={'Claims: ' + (claims.map((claim, i) => claimed(claim) + ', reviewer ' + claim[2] + ', your ruling ' + ruling(i)).join('; ') || 'none') + '.'}
      rows={[{
        name: 'the claims', empty: 'no claims today', items: claims.map((claim, i) => ({
          text: claimed(claim), sub: 'reviewer ' + claim[2] + ' · ' + ruling(i),
          tone: !check ? 'cool' as const : ruled[i] === wanted[i] ? 'good' as const : 'bad' as const,
        })),
      }]} />
    {check && ruled.length > claims.length && <p className="kit-note">You ruled on {show(ruled.length)} claims, and there are {claims.length}.</p>}
  </Frame>;
}

export const office: Replay = {
  score: 'debates are settled by the log.',
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, rulings, 'a list of True and False');
    if (problem) return problem;
    const { claims, day, log, wanted } = read(cases[index]);
    const ruled = check.value as boolean[];
    if (check.ok) return claims.length ? 'Each claim was ruled by what the log shows, whatever the reviewer said.'
      : 'There were no claims, so there is nothing to rule on.';
    const i = wanted.findIndex((due, at) => ruled[at] !== due);
    if (i < 0 || ruled[i] === undefined) return 'Send one ruling for each claim, in order. There are ' + claims.length + '.';
    const claim = claims[i];
    const lead = ruled[i] ? 'Your office sailed on ' : 'Your office held ';
    const review = ruled[i] && claim[2] === 'agrees' ? ' The reviewer agreed, and that proves nothing.'
      : !ruled[i] && claim[2] === 'objects' ? ' The reviewer objected, but the log decides.' : '';
    return lead + claimed(claim) + ', though ' + evidence(claim, day, log) + '.' + review;
  },
  View: Office,
};
