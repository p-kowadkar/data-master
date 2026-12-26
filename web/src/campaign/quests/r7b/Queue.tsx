import { unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Stage, brief, capital, joined, listOf, odd, plural } from './shared';

function read([args, wanted]: Fixture) {
  const [arrive, need, slots, room] = args as [number[], number[], number, number];
  return { arrive, need, slots, room, wanted: wanted as number[][] };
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
/** Cache units held by the letters seated at one step. */
const held = (ids: unknown[] | undefined, need: number[]) =>
  (ids ?? []).reduce<number>((sum, id) => sum + (typeof id === 'number' ? need[id] ?? 0 : 0), 0);

/** Who sits at the table on each step: a row for each letter, a column for each step. */
function Timetable(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { arrive, need, slots, room, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = schedule(check);
  const columns = Math.max(1, Math.min(14, Math.max(wanted.length, sent?.length ?? 0)));
  const wide = Math.min(16, 100 / columns);
  const hidden = check && sent ? sent.length - columns : 0;
  const foot = 12 + need.length * 11;
  const height = foot + (check ? 22 : 3) + (hidden > 0 ? 7 : 0);
  const told = (steps: unknown[][]) => steps.length
    ? steps.slice(0, 14).map((ids, t) => 'step ' + t + ', ' + letters(ids)).join('; ')
      + (steps.length > 14 ? ', and more' : '')
    : 'no steps';
  const label = (need.length
    ? plural(need.length, 'letter') + ' for ' + plural(slots, 'place') + ' and ' + plural(room, 'unit') + ' of cache. '
      + need.map((units, i) => 'Letter ' + i + ' arrives at step ' + arrive[i] + ' and needs ' + units).join('. ') + '.'
    : 'No letters are queued.')
    + (!check ? ' Cast to see who sits at each step.'
      : (sent ? ' Your schedule: ' + told(sent) + '.' : ' Your spell sent back no schedule.')
        + (check.ok ? '' : ' Needed: ' + told(wanted) + '.'));
  const tally = (y: number, name: string, count: (ids: unknown[] | undefined) => number, limit: number) => <g>
    <text className="r7b-head" x="4" y={y}>{name}</text>
    {Array.from({ length: columns }, (_, t) => {
      const got = sent?.[t] ? count(sent[t]) : undefined;
      const good = got !== undefined && got <= limit && got === (wanted[t] ? count(wanted[t]) : 0);
      return <text key={t} className={'r7b-mid r7b-count ' + (good ? 'tone-good' : 'tone-bad')} x={26 + (t + .5) * wide} y={y}>
        {got === undefined ? '–' : wide < 12 ? got : got + '/' + limit}
      </text>;
    })}
  </g>;

  return <Stage {...props} label="Queues"
    keys="A gold line marks where a letter arrives. Teal is a right seat, coral a wrong one, dashed a missed one. The foot counts places and cache."
    detail={([args]) => {
      const [at, units, places, cache] = args as [number[], number[], number, number];
      return <>{units.length ? <>arrive {at.join(', ')}<br />needs {units.join(', ')}</> : 'no letters'}<br />
        {plural(places, 'place')}, cache {cache}</>;
    }}
    verdict={(fixture, result) => {
      const steps = read(fixture).wanted.length;
      if (!result) return 'Needs ' + plural(steps, 'step');
      if (result.ok) return plural(steps, 'step');
      const mine = schedule(result);
      return !mine ? 'No answer' : mine.length === steps ? 'Wrong seats' : 'Ran ' + stepCount(mine.length);
    }}>
    <svg className="r7b-timetable" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
      <rect className="r7b-night" x=".5" y=".5" width="129" height={height - 1} rx="4" />
      <text className="r7b-head" x="4" y="7">letter</text>
      {Array.from({ length: columns }, (_, t) => <text key={t} className="r7b-head r7b-mid" x={26 + (t + .5) * wide} y="7">{t}</text>)}
      {need.map((units, i) => {
        const y = 10 + i * 11;
        return <g key={i}>
          <text className="r7b-name" x="4" y={y + 7}>{i}<tspan className="r7b-need" dx="3">×{units}</tspan></text>
          {Array.from({ length: columns }, (_, t) => {
            const early = t < arrive[i];
            const mine = !!sent?.[t]?.includes(i);
            const due = !!check && !!wanted[t]?.includes(i);
            const kind = mine ? (due ? 'right' : 'wrong') : due ? 'owed' : early ? 'away' : 'free';
            return <rect key={t} className={'r7b-cell r7b-' + kind} x={26 + t * wide + .6} y={y} width={wide - 1.2} height="9" rx="1.5" />;
          })}
          {!check && Array.from({ length: Math.max(0, Math.min(units, columns - arrive[i])) }, (_, k) =>
            <circle key={k} className="r7b-token" cx={26 + (arrive[i] + k + .5) * wide} cy={y + 4.5} r={Math.min(3.2, wide / 2 - 1)} />)}
          {arrive[i] < columns && <path className="r7b-arrive" d={'M' + (26 + arrive[i] * wide + .4) + ' ' + (y - .5) + 'v10'} />}
        </g>;
      })}
      {!need.length && <text className="r7b-head r7b-mid" x="65" y="12">the queue is empty</text>}
      {check && tally(foot + 8, 'places', ids => ids?.length ?? 0, slots)}
      {check && tally(foot + 17, 'cache', ids => held(ids, need), room)}
      {hidden > 0 && <text className="r7b-head r7b-end" x="126" y={foot + 25}>+{plural(hidden, 'more step')}</text>}
    </svg>
  </Stage>;
}

/** The first rule the schedule breaks, in the order the steps run. */
function broken(sent: unknown[][], { arrive, need, slots, room }: ReturnType<typeof read>) {
  const had = need.map(() => 0);
  for (let t = 0; t < sent.length; t++) {
    const ids = sent[t] as number[];
    const step = 'Step ' + t;
    const stray = ids.find(id => typeof id !== 'number' || need[id] === undefined);
    if (stray !== undefined) return step + ' holds ' + brief(stray, 12) + ', which is not a letter number. Letters are numbered from 0.';
    if (new Set(ids).size < ids.length) return step + ' seats the same letter twice.';
    if (ids.length > slots) return step + ' seats ' + ids.length + ' letters, but there are only ' + plural(slots, 'place') + '.';
    const early = ids.find(id => arrive[id] > t);
    if (early !== undefined) return step + ' seats letter ' + early + ', which does not arrive until step ' + arrive[early] + '.';
    const units = held(ids, need);
    if (units > room) return step + ' seats ' + letters(ids) + ', which hold ' + units + ' units of cache. There are only ' + room + '.';
    const done = ids.find(id => had[id] >= need[id]);
    if (done !== undefined) return step + ' still seats letter ' + done + ', which already has all its tokens. It should have left.';
    const jumped = ids.find(id => !had[id] && had.slice(0, id).some((count, i) => !count && !ids.includes(i)));
    if (jumped !== undefined) {
      const waiting = had.findIndex((count, i) => !count && !ids.includes(i));
      return step + ' seats letter ' + jumped + ' while letter ' + waiting + ', ahead of it in the queue, still waits. Nobody jumps the queue.';
    }
    ids.forEach(id => had[id]++);
  }
  return '';
}

export const queue: Replay = {
  score: 'queues move as they should.',
  showcase: 2,
  explain(index, cases, checks) {
    const check = checks[index];
    const table = read(cases[index]);
    const { need, wanted } = table;
    const problem = unusable(check, () => !!schedule(check), 'one list of letter numbers for each step, inside a list');
    if (problem) return problem;
    const sent = schedule(check)!;
    if (check.ok) {
      return need.length
        ? 'Every letter is done in ' + plural(wanted.length, 'step') + ': nobody sits early, jumps the queue or overflows the cache.'
        : 'No letters are queued, so there are no steps.';
    }
    if (odd(check)) return 'Your schedule holds something other than letter numbers, such as a set. Use plain lists.';
    const rule = broken(sent, table);
    if (rule) return rule;
    const at = wanted.findIndex((ids, t) => !same(sent[t], ids));
    if (at < 0) {
      if (sent.length <= wanted.length) return 'The seats look right. Send back plain lists of letter numbers.';
      return (need.length ? 'Every letter is done in ' + plural(wanted.length, 'step')
        : 'No letters are queued, so there should be no steps') + ', but your schedule runs to ' + stepCount(sent.length) + '.';
    }
    const due = wanted[at];
    if (at >= sent.length) {
      return 'Your schedule stops after ' + plural(sent.length, 'step') + ', but it takes ' + plural(wanted.length, 'step') + '.'
        + (due.length ? '' : ' A step with nobody seated is still a step, written [].');
    }
    const got = sent[at];
    const step = 'Step ' + at;
    if (got.length === due.length && due.every(id => got.includes(id))) {
      return step + ' holds the right letters. List their numbers smallest first.';
    }
    const before = at ? wanted[at - 1] : [];
    const missing = due.filter(id => !got.includes(id));
    const fresh = missing.filter(id => !before.includes(id));
    const why = fresh.length
      ? ' ' + capital(letters(fresh)) + (fresh.length === 1 ? ' has' : ' have') + ' arrived and there is a place and cache free, so '
        + (fresh.length === 1 ? 'it sits' : 'they sit') + ' down at once.'
      : missing.length ? ' ' + capital(letters(missing)) + ' still ' + (missing.length === 1 ? 'needs' : 'need') + ' tokens and must stay.' : '';
    return step + ' should seat ' + letters(due) + '. Yours seats ' + letters(got) + '.' + why;
  },
  View: Timetable,
};
