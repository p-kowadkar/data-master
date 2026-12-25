import { unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Stage, brief, capital, joined, listOf, odd, plural } from './shared';

function read([args, wanted]: Fixture) {
  const [lengths, slots] = args as [number[], number];
  return { lengths, slots, wanted: wanted as number[][] };
}
/** The spell's schedule, when it is a list holding one list for each step. */
function schedule(check?: WorkshopCheck) {
  const steps = listOf(check);
  return steps?.every(Array.isArray) ? steps as unknown[][] : undefined;
}
function letters(ids: unknown[]) {
  if (!ids.length) return 'nobody';
  const names = ids.slice(0, 6).map(id => brief(id, 8));
  if (ids.length > 6) names.push(ids.length - 6 + ' more');
  return (ids.length === 1 ? 'letter ' : 'letters ') + joined(names);
}
const same = (got: unknown[] | undefined, need: number[]) =>
  !!got && got.length === need.length && need.every((id, i) => got[i] === id);
/** A returned list is cut off at 64 entries on its way here. */
const stepCount = (count: number) => count >= 64 ? '64 or more steps' : plural(count, 'step');

/** Who sits at the table on each step: a row for each letter, a column for each step. */
function Timetable(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { lengths, slots, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = schedule(check);
  const columns = Math.max(1, Math.min(14, Math.max(wanted.length, sent?.length ?? 0)));
  const wide = Math.min(16, 100 / columns);
  const hidden = check && sent ? sent.length - columns : 0;
  const foot = 12 + lengths.length * 11;
  const height = foot + (check ? 13 : 3) + (hidden > 0 ? 7 : 0);
  const told = (steps: unknown[][]) => steps.length
    ? steps.slice(0, 14).map((ids, t) => 'step ' + (t + 1) + ', ' + letters(ids)).join('; ')
      + (steps.length > 14 ? ', and more' : '')
    : 'no steps';
  const label = (lengths.length
    ? plural(lengths.length, 'letter') + ' queued for ' + plural(slots, 'place') + ', needing ' + joined(lengths.map(String)) + ' tokens.'
    : 'No letters are queued.')
    + (!check ? ' Cast to see who sits at each step.'
      : (sent ? ' Your schedule: ' + told(sent) + '.' : ' Your spell sent back no schedule.')
        + (check.ok ? '' : ' Needed: ' + told(wanted) + '.'));
  return <Stage {...props} label="Queues"
    keys="Teal is a seat at the right step, coral a seat that should not be, dashed a seat that letter missed. The foot counts the places filled, in teal when the count is right."
    detail={([args]) => <>{(args[0] as number[]).length ? 'needs ' + (args[0] as number[]).join(', ') : 'no letters'}<br />
      {plural(Number(args[1]), 'place')}</>}
    verdict={(fixture, result) => {
      const need = read(fixture).wanted.length;
      if (!result) return 'Needs ' + plural(need, 'step');
      if (result.ok) return plural(need, 'step');
      const mine = schedule(result);
      return !mine ? 'No answer' : mine.length === need ? 'Wrong seats' : 'Ran ' + stepCount(mine.length);
    }}>
    <svg className="r7b-timetable" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
      <rect className="r7b-night" x=".5" y=".5" width="129" height={height - 1} rx="4" />
      <text className="r7b-head" x="4" y="7">letter</text>
      {!check ? <text className="r7b-head" x="26" y="7">tokens each one needs</text>
        : Array.from({ length: columns }, (_, t) => <text key={t} className="r7b-head r7b-mid" x={26 + (t + .5) * wide} y="7">{t + 1}</text>)}
      {lengths.map((length, i) => {
        const y = 10 + i * 11;
        return <g key={i}>
          <text className="r7b-name" x="4" y={y + 7}>{i}<tspan className="r7b-need" dx="3">×{length}</tspan></text>
          {!check
            ? Array.from({ length: Math.min(length, 10) }, (_, t) => <circle key={t} className="r7b-token" cx={30 + t * 10} cy={y + 4.5} r="3.6" />)
            : Array.from({ length: columns }, (_, t) => {
              const mine = !!sent?.[t]?.includes(i);
              const need = !!wanted[t]?.includes(i);
              const kind = mine ? (need ? 'right' : 'wrong') : need ? 'owed' : 'free';
              return <rect key={t} className={'r7b-cell r7b-' + kind} x={26 + t * wide + .6} y={y} width={wide - 1.2} height="9" rx="1.5" />;
            })}
        </g>;
      })}
      {!lengths.length && <text className="r7b-head r7b-mid" x="65" y="12">the queue is empty</text>}
      {check && <g>
        <text className="r7b-head" x="4" y={foot + 8}>filled</text>
        {Array.from({ length: columns }, (_, t) => {
          const filled = sent?.[t]?.length;
          const good = filled !== undefined && filled <= slots && filled === (wanted[t]?.length ?? 0);
          return <text key={t} className={'r7b-mid r7b-count ' + (good ? 'tone-good' : 'tone-bad')} x={26 + (t + .5) * wide} y={foot + 8}>
            {filled === undefined ? '–' : wide < 10 ? filled : filled + '/' + slots}
          </text>;
        })}
      </g>}
      {hidden > 0 && <text className="r7b-head r7b-end" x="126" y={foot + 16}>+{plural(hidden, 'more step')}</text>}
    </svg>
  </Stage>;
}

export const queue: Replay = {
  score: 'queues move as they should.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { lengths, slots, wanted } = read(cases[index]);
    const problem = unusable(check, () => !!schedule(check), 'one list of letter numbers for each step, inside a list');
    if (problem) return problem;
    const sent = schedule(check)!;
    if (check.ok) {
      return lengths.length
        ? 'Every letter is done after ' + plural(wanted.length, 'step') + ', and no place sits empty while a letter waits.'
        : 'No letters are queued, so there are no steps.';
    }
    if (odd(check)) return 'Your schedule holds something other than letter numbers, such as a set. Use plain lists.';
    const at = wanted.findIndex((need, t) => !same(sent[t], need));
    if (at < 0) {
      if (sent.length <= wanted.length) return 'The seats look right. Send back plain lists of letter numbers.';
      return (lengths.length ? 'Every letter is done after ' + plural(wanted.length, 'step')
        : 'No letters are queued, so there should be no steps') + ', but your schedule runs to ' + stepCount(sent.length) + '.';
    }
    if (at >= sent.length) {
      return 'Your schedule stops after ' + plural(sent.length, 'step') + '. These letters need ' + plural(wanted.length, 'step') + '.';
    }
    const need = wanted[at];
    const got = sent[at];
    const step = 'Step ' + (at + 1);
    if (got.length > slots) return step + ' seats ' + got.length + ' letters, but there are only ' + plural(slots, 'place') + '.';
    const stray = got.find(id => typeof id !== 'number');
    if (stray !== undefined) {
      return step + ' holds ' + brief(stray, 12) + ', which is not a letter number. Use the numbers themselves, counted from 0.';
    }
    if (got.length === need.length && need.every(id => got.includes(id))) {
      return step + ' holds the right letters. List their numbers smallest first.';
    }
    const before = at ? wanted[at - 1] : [];
    // A letter that has had all its tokens, yet is still in the spell's batch.
    const gone = (got as number[]).find(id => !need.includes(id)
      && wanted.slice(0, at).filter(ids => ids.includes(id)).length >= lengths[id]);
    if (gone !== undefined) {
      const next = need.filter(id => !before.includes(id));
      return step + ' still seats letter ' + gone + ', which already has '
        + (lengths[gone] === 1 ? 'its one token' : 'all ' + lengths[gone] + ' of its tokens') + '. It should have left'
        + (next.length ? ', and ' + letters(next) + ' should sit down' : '') + '.';
    }
    const done = before.filter(id => !need.includes(id));
    const freed = done.length && need.some(id => !before.includes(id))
      ? ' ' + capital(letters(done)) + ' finished the step before, so the next in line sits down at once.' : '';
    return step + ' should seat ' + letters(need) + ' at ' + plural(slots, 'place') + '. Yours seats ' + letters(got) + '.' + freed;
  },
  View: Timetable,
};
