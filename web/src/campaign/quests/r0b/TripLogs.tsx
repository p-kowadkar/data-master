import { Matrix, Note, Tokens, answer, show, unusable } from '../../kit';
import type { Cell, Chip, Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { CaseCards } from '../../replay';

type Log = Record<string, unknown>;

function read([[first, second], wanted]: Fixture) {
  return { first: first as Log, second: second as Log, wanted: wanted as string[] };
}

const has = (log: Log, name: string) => Object.keys(log).includes(name);
const word = (value: unknown) => typeof value === 'string' && value
  ? value.length > 10 ? value.slice(0, 9) + '…' : value : show(value, 16);
const entry = (log: Log, name: string) => has(log, name) ? word(log[name]) : 'blank';
const names = (first: Log, second: Log) => [...new Set([...Object.keys(first), ...Object.keys(second)])].sort();
const brief = (log: Log) => Object.entries(log).map(([name, value]) => name + ' ' + word(value)).join(', ') || 'nothing';
const some = (items: unknown[]) => items.slice(0, 3).map(word).join(', ') + (items.length > 3 ? ', …' : '');
const join = (items: string[]) => items.length > 1
  ? items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1] : items.join('');

/** The list a spell sent back, or undefined when it sent no list. */
function listed(check?: WorkshopCheck) {
  const value = answer(check);
  // A set arrives here as a sorted list, so the type name has to rule it out.
  return Array.isArray(value) && !check?.actual?.startsWith('A value') ? value as unknown[] : undefined;
}

/** In a list of names, a name left out reads as "same". A list of anything else says nothing about it. */
const readable = (items: unknown[]) => items.every(item => typeof item === 'string');

/** Whether two answers name the same things, in any order. */
function alike(one: unknown[], other: unknown[]) {
  const key = (items: unknown[]) => JSON.stringify([...new Set(items.map(item => JSON.stringify(item)))].sort());
  return key(one) === key(other);
}

/** The real differences in words, with the settings only one trip has grouped together. */
function story(first: Log, second: Log, wanted: string[]) {
  const alone = (trip: number, only: string[]) => only.length
    ? [join(only) + (only.length > 1 ? ' are' : ' is') + ' only on trip ' + trip] : [];
  return join([
    ...wanted.filter(name => has(first, name) && has(second, name))
      .map(name => name + ' went from ' + word(first[name]) + ' to ' + word(second[name])),
    ...alone(1, wanted.filter(name => !has(second, name))),
    ...alone(2, wanted.filter(name => !has(first, name))),
  ]);
}

function Logs(props: ReplayProps) {
  const { cases, checks, painted, selected, select } = props;
  const { first, second, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const got = listed(check);
  // The same two logs, handed to the spell the other way round.
  const swapped = check ? painted?.[selected] : undefined;
  const again = listed(swapped);
  const all = names(first, second);
  // The spell's own list, in its order: teal the first time it names a real difference.
  const sent = (got ?? []).map((item, i): Chip & { right: boolean } => {
    const right = typeof item === 'string' && wanted.includes(item) && got!.indexOf(item) === i;
    return { text: word(item), tone: right ? 'good' : 'bad', right };
  });

  const value = (log: Log, name: string): Cell => {
    const moved = !!check && wanted.includes(name);
    return { text: entry(log, name), tone: moved ? 'warm' : has(log, name) ? 'cool' : 'dim', shade: moved ? .5 : .25 };
  };
  const call = (items: unknown[] | undefined, name: string): Cell => {
    const flagged = !!items?.includes(name);
    if (!items || (!flagged && !readable(items))) return { text: '?', tone: 'bad', shade: .5 };
    return { text: flagged ? 'differs' : 'same', tone: flagged === wanted.includes(name) ? 'good' : 'bad', shade: .5 };
  };
  const cells: Cell[][] = all.map(name => [value(first, name), value(second, name),
    ...(check ? [call(got, name)] : []), ...(swapped ? [call(again, name)] : [])]);

  const said = (items: unknown[], name: string) => items.includes(name) ? 'differs'
    : readable(items) ? 'same' : 'nothing clear';
  const label = 'Two trip logs. ' + all.map(name => name + ' is ' + entry(first, name) + ' on trip 1 and '
    + entry(second, name) + ' on trip 2' + (got ? ', your spell says ' + said(got, name) : '')
    + (again ? ', and with trip 2 handed in first it says ' + said(again, name) : '')).join('. ') + '.'
    + (!check ? ' Your spell has not been cast yet.'
      : ' The settings that really differ: ' + (wanted.join(', ') || 'none') + '.' + (got ? '' : ' Your spell sent back no list.'))
    + (swapped && !again ? ' With trip 2 handed in first it sends back no list.' : '');
  const wrong = sent.filter(chip => !chip.right).slice(0, 8).map(chip => chip.text);
  const spoken = !got ? 'Your spell sent back no list.'
    : 'Your list, in the order your spell sent it: ' + (sent.slice(0, 12).map(chip => chip.text).join(', ') || 'nothing named')
      + '.' + (wrong.length ? ' Wrong or repeated: ' + wrong.join(', ') + '.' : '');

  // Says what the swapped column is, and compares the two answers only when both are lists of names.
  const note = !swapped || (!got && !again) ? ''
    : !again ? 'Hand your spell trip 2 first and it sends back no list.'
      : 'Swapped hands your spell trip 2 first.' + (!got || !readable(got) || !readable(again) ? ''
        : alike(got, again) ? ' It names the same settings.'
          : ' Now it names different settings, but a fair comparison would not care about the order.');

  return <div className="replay">
    <figure>
      <Matrix label={label} corner="setting" rows={all} cells={cells}
        cols={['trip 1', 'trip 2', ...(check ? ['you say'] : []), ...(swapped ? ['swapped'] : [])]} />
      {check && <Tokens label={spoken}
        rows={[{ name: 'your list', items: sent, empty: got ? 'nothing named' : 'no list' }]} />}
      {note && <Note>{note}</Note>}
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Log pairs" detail={fixture => {
        const { first, second } = read(fixture);
        return <small>1: {brief(first)}<br />2: {brief(second)}</small>;
      }} verdict={(fixture, check) => {
        const right = read(fixture).wanted.join(', ') || 'none';
        if (!check) return 'Needs ' + right;
        if (check.ok) return right;
        const got = listed(check);
        return !got ? 'No list' : !got.length ? 'Named none' : readable(got) ? 'Sent ' + some(got) : 'Not only names';
      }} />
      {select && <p className="replay-key">Gold: the trips disagree here. Teal: a right call. Coral: a wrong one.</p>}
    </div>
  </div>;
}

export const tripLogs: Replay = {
  score: 'log pairs compared right.',
  // Each pair again with the two logs swapped, since a comparison should not care which came first.
  samples: cases => cases.map(([[first, second]]) => [second, first]),
  explain(index, cases, checks, painted) {
    const check = checks[index];
    if (check.actual?.startsWith('A value')) {
      return 'Your spell sent back a' + check.actual.slice(1) + '. Return a list of setting names, in alphabetical order.';
    }
    const problem = unusable(check, Array.isArray, 'a list of setting names');
    if (problem) return problem;
    const { first, second, wanted } = read(cases[index]);
    const got = check.value as unknown[];
    const again = listed(painted?.[index]);
    const turned = !!again && !alike(got, again);
    const truth = wanted.length ? 'Here ' + story(first, second, wanted) + '.' : 'The two logs agree on everything.';
    if (check.ok) {
      return truth + (!wanted.length ? ' Your spell named nothing.' : wanted.length === 1 ? ' Your spell named just that.'
        : ' Your spell named just those.') + (turned ? ' Swap the logs, though, and your answer changes.' : '');
    }
    const all = names(first, second);
    const odd = got.findIndex(item => typeof item !== 'string' || !all.includes(item));
    const missed = wanted.find(name => !got.includes(name));
    const unmoved = all.find(name => got.includes(name) && !wanted.includes(name));
    const twice = all.find(name => got.indexOf(name) !== got.lastIndexOf(name));
    const fault = odd >= 0 ? 'Yours lists ' + word(got[odd]) + (typeof got[odd] === 'string'
      ? ', which neither log uses as a setting’s name.' : ', but each entry should be just a setting’s name.')
      : missed ? 'Yours misses ' + missed + (again?.includes(missed) ? ', yet finds it with the logs swapped.' : '.')
        : unmoved ? 'Yours lists ' + unmoved + ', which reads the same on both trips.'
          : twice ? 'Yours lists ' + twice + ' twice.'
            : 'Those are the right names out of order. Put them in alphabetical order.';
    return truth + ' ' + fault;
  },
  showcase: 1,
  View: Logs,
};
