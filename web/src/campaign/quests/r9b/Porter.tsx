import { Frame, Tokens, show, tone, unusable } from '../../kit';
import type { Replay, ReplayProps } from '../../kit';
import type { Fixture } from '../../../workshop/exercises';

type Event = [string, string | null];

const JETTIES: Record<string, [number, number]> = { North: [65, 9], East: [108, 37], South: [65, 65], West: [22, 37] };
/** Where the trunk stands on the way to each jetty, clear of the inn and the names. */
const LANDINGS: Record<string, [number, number]> = { North: [65, 24], East: [84, 37], South: [65, 52], West: [46, 37] };
const and = (names: string[]) => names.length < 2 ? names.join('')
  : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];

function read([inputs, expected]: Fixture) {
  const guest = inputs[0] as string;
  const events = inputs[1] as Event[];
  const wanted = expected as string | null;
  const forget = events.reduce((last, [who, pier], i) => who === guest && pier === null ? i : last, -1);
  const mine = events.filter(([who, pier]) => who === guest && pier !== null).map(([, pier]) => pier!);
  const kept = events.slice(forget + 1).filter(([who, pier]) => who === guest && pier !== null).map(([, pier]) => pier!);
  // A pier given again after the forget may be used once more.
  const forgotten = [...new Set(events.slice(0, Math.max(0, forget))
    .filter(([who, pier]) => who === guest && pier !== null).map(([, pier]) => pier!))].filter(pier => !kept.includes(pier));
  const others = events.filter(([who, pier]) => who !== guest && pier !== null).map(([, pier]) => pier!);
  return { guest, events, wanted, forget, mine, forgotten, others };
}

function truth({ guest, wanted, forget }: ReturnType<typeof read>) {
  if (wanted !== null) return forget < 0 ? 'The newest pier for ' + guest + ' is ' + wanted + '.'
    : guest + ' gave ' + wanted + ' after asking to be forgotten, so ' + wanted + ' may be used.';
  return forget < 0 ? 'No event gives ' + guest + ' a pier, so the answer is None.'
    : guest + ' asked to be forgotten and gave no pier since, so the answer is None.';
}

function Desk(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const story = read(cases[selected]);
  const { guest, events, forget, forgotten } = story;
  const check = checks?.[selected];
  const got = check?.value;
  const jetty = typeof got === 'string' && Object.prototype.hasOwnProperty.call(JETTIES, got) ? got : undefined;
  const at = jetty ? JETTIES[jetty] : undefined;
  // With no jetty to go to, the trunk never leaves the inn.
  const home = check !== undefined && !jetty;
  const trunk = jetty ? LANDINGS[jetty] : [71, 37];
  const moved = !check ? 'Waiting for your porter.' : got === undefined ? 'Your porter got no answer.'
    : jetty ? 'Your porter took the trunk to ' + jetty + '.'
    : got === null ? 'Your porter kept the trunk at the inn, using no pier.'
      : 'Your porter was given ' + check.actual?.slice(0, 40) + ', which is no pier.';
  const log = 'Events in order: ' + (events.map(([who, pier]) => who + (pier === null ? ' says forget' : ' gives ' + pier)).join(', ') || 'none') + '.';

  return <Frame {...props} label="Guest books" detail={([args]) => <>for {String(args[0])}<br />{(args[1] as Event[])
    .filter(([who]) => who === args[0]).map(([, pier]) => pier ?? 'forget').join(', ') || 'no events'}</>}
    keys="The trunk is where your porter went. A struck pier is one this guest asked us to forget.">
    <svg className="porter-map" viewBox="0 0 130 74" role="img"
      aria-label={'Looking for ' + guest + '. ' + (forgotten.length ? 'Forgotten: ' + and(forgotten) + '. ' : '') + moved}>
      <rect className="porter-water" x="0" y="0" width="130" height="74" rx="4" />
      {Object.entries(JETTIES).map(([name, [x, y]]) => <path key={name} className="porter-walk" d={'M65 37L' + x + ' ' + y} />)}
      {at && <path className={'porter-path tone-' + tone(check)} d={'M65 37L' + at[0] + ' ' + at[1]} />}
      {Object.entries(JETTIES).map(([name, [x, y]]) => <g key={name}
        className={'porter-jetty' + (forgotten.includes(name) ? ' forgotten' : '') + (name === jetty ? ' chosen tone-' + tone(check) : '')}>
        <rect x={x - 18} y={y - 7} width="36" height="14" rx="3" />
        <text x={x} y={y + 2.4}>{name}</text>
        {forgotten.includes(name) && <path d={'M' + (x - 13) + ' ' + y + 'H' + (x + 13)} />}
      </g>)}
      <g className="porter-inn">
        <rect x="52" y="30" width="26" height="14" rx="3" />
        <text x={home ? 58.5 : 65} y="39.4">inn</text>
      </g>
      {check && <g className={'porter-trunk tone-' + tone(check)} transform={'translate(' + trunk + ')'}>
        <path className="porter-handle" d="M-2.5-4v-2h5v2" />
        <rect x="-6" y="-4" width="12" height="8" rx="1.5" />
        <path d="M-2.5-4v8M2.5-4v8" />
      </g>}
      {check && !jetty && got !== null && <text className="porter-lost" x="88" y="57">?</text>}
    </svg>
    <Tokens label={log} rows={[{
      name: 'the guest book, oldest first', empty: 'no events', items: events.map(([who, pier], i) => {
        if (who !== guest) return { text: pier ?? 'forget', sub: who, tone: 'dim' };
        if (pier === null) return { text: 'forget', sub: who, tone: 'warm', mark: true };
        return i < forget ? { text: <s>{pier}</s>, sub: who, tone: 'plain' } : { text: pier, sub: who, tone: 'cool' };
      }),
    }]} />
  </Frame>;
}

export const porter: Replay = {
  score: 'guests are found as they wished.',
  explain(index, cases, checks) {
    const story = read(cases[index]);
    const { guest, mine, forgotten, others } = story;
    const check = checks[index];
    const got = check.value;
    if (got !== null) {
      // NaN and infinity are copied as text, so Python's printout says whether this really was a string.
      const problem = unusable(check, value => typeof value === 'string' && /^['"]/.test(check.actual ?? ''), 'a pier name or None');
      if (problem) return problem;
    }
    if (check.ok) return truth(story);
    const sent = got === null ? ' Your spell sent None.'
      : forgotten.includes(got as string) ? ' Your spell brought back ' + got + ', which ' + guest + ' asked us to forget.'
        : mine.includes(got as string) ? ' Your spell sent ' + got + ', an older pier.'
          : others.includes(got as string) ? ' Your spell sent ' + got + ', which came from someone else’s event.'
            : ' Your spell sent ' + show(got) + '.';
    return truth(story) + sent;
  },
  View: Desk,
};
