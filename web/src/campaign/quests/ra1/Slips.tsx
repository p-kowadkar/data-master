import { Bars, show, tone, unusable, verdict } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Layout, listed, plural } from './shared';

const lastWord = (slip: string) => slip.split(' ').pop() ?? '';
function read([[slips], wanted]: Fixture) {
  const all = slips as string[];
  const picks = all.map(lastWord);
  const count = (pier: string) => picks.filter(pick => pick === pier).length;
  // Piers in the order their first slip appears, which is also how a tie is settled.
  return { slips: all, picks, count, piers: [...new Set(picks)], wanted: String(wanted) };
}
/** A string the spell returned. A float such as nan also arrives as text, but without Python's quotes. */
const word = (check?: WorkshopCheck) =>
  typeof check?.value === 'string' && /^['"]/.test(check.actual ?? '') ? check.value : undefined;

function SealedOrders(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { slips, piers, count } = read(cases[selected]);
  const check = checks?.[selected];
  const said = word(check);
  const whole = said !== undefined && slips.includes(said);
  const voted = (slip: string) => said !== undefined && (whole ? slip === said : lastWord(slip) === said);
  const sent = !check ? '' : whole ? ' Your spell sent back a whole slip: ' + said + '.'
    : check.value === undefined ? ' Your spell sent nothing that can be shown.'
      : ' Your spell sent ' + show(check.value, 30) + '.';
  return <Layout {...props} label="Sealed orders" detail={fixture => <>{read(fixture).picks.map(pick => pick[0]).join(' ')}</>}
    verdict={(fixture, result) => verdict(fixture[1], result)}
    keys="Each slip’s last word is its vote, and a card shows those votes by initial. A lit slip is one your answer points to.">
    <div role="group" aria-label={slips.map((slip, i) => 'Slip ' + (i + 1) + ': ' + slip + '.').join(' ') + sent}>
      <ol className="ra1-slips">
        {slips.map((slip, i) => {
          const words = slip.split(' ');
          const end = words.pop();
          return <li key={i} className={voted(slip) ? 'voted tone-' + tone(check) : ''}>
            <i aria-hidden="true" />{words.join(' ')} <b>{end}</b>
          </li>;
        })}
      </ol>
    </div>
    {check && <Bars label={'Votes by last word: ' + piers.map(pier => pier + ' ' + count(pier)).join(', ') + '.' + sent}
      max={slips.length} rows={piers.map(pier => ({
        name: pier, value: count(pier), tone: pier === said ? tone(check) : 'cool', note: pier === said ? 'yours' : undefined,
      }))} />}
  </Layout>;
}

export const slips: Replay = {
  score: 'orders are read right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, () => word(check) !== undefined, 'a pier name, as a string');
    if (problem) return problem;
    const { slips: all, piers, count, wanted } = read(cases[index]);
    const best = count(wanted);
    const tied = piers.filter(pier => count(pier) === best);
    const truth = all.length === 1 ? 'The only slip ends on ' + wanted + '.'
      : tied.length > 1 ? listed(tied) + ' tie at ' + plural(best, 'slip') + ' each, and ' + wanted + ' comes first.'
        : wanted + ' ends ' + best + ' of the ' + all.length + ' slips, more than any other pier.';
    if (check.ok) return truth + ' Your spell says so.';
    const said = word(check)!;
    if (all.includes(said)) return truth + ' Your spell sent back a whole slip. Only its last word is the vote.';
    if (!count(said)) return truth + ' Yours said ' + show(said, 20) + ', which no slip ends on.';
    return truth + ' Yours said ' + show(said, 20) + (count(said) === best ? ', which ties but comes later.'
      : ', which ends only ' + plural(count(said), 'slip') + '.');
  },
  View: SealedOrders,
};
