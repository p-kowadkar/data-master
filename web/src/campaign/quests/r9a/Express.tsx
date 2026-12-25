import { Frame, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

// A departure board, the train it summons, and the notices the search brought back.

type Notice = [number, boolean, number];
const SHOWN = 6;
function read([args, wanted]: Fixture) {
  const [notices, minimum] = args as [Notice[], number];
  const usable = (notice: Notice) => notice[1] && notice[0] >= minimum;
  // The newest usable notice, and the first of them when two share a date.
  const best = notices.reduce((top, notice, i) => usable(notice) && (top < 0 || notice[0] > notices[top][0]) ? i : top, -1);
  return { notices, minimum, usable, best, wanted: wanted as number | null };
}
/** True when the spell answered with a platform number or with None. */
const plain = (value: unknown) => value === null || typeof value === 'number';
const spoken = (value: unknown) => value === null ? 'None' : 'platform ' + show(value, 10);

function Station(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { notices, minimum, usable, best, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const value = check?.value;
  const known = !!check && !check.error && plain(value);
  const train = !known ? 'idle' : value === null ? check.ok ? 'lamp' : 'dark' : check.ok ? 'real' : 'phantom';
  const rows = notices.slice(0, SHOWN);
  // A wrong cast where silence was the answer: no notice can be ringed, so the drawing has to say it.
  const silent = !!check && !check.ok && best < 0;
  const height = 34 + Math.max(1, rows.length) * 12 + 9;
  const board = !check ? 'platform ?' : !known ? 'no platform' : value === null ? 'wait and ask' : 'platform ' + show(value, 5);
  const label = 'Notices, best match first. ' + (notices.length ? notices.map(([day, official, place], i) =>
    (i + 1) + ': day ' + day + ', ' + (official ? 'official' : 'unofficial') + ', platform ' + place
    + (day < minimum ? ', too old' : '')).join('. ') + '.' : 'None were found.')
    + ' Only day ' + minimum + ' or later counts. '
    + (!check ? 'Not cast yet.' : (known ? 'Your spell answers ' + spoken(value) + '.' : 'Your spell gave no platform.')
      + (train === 'phantom' ? ' The phantom train arrives.' : '') + (check.ok ? '' : ' Needed: ' + spoken(wanted) + '.'));

  return <Frame {...props} label="Requests"
    keys="Bright notices are official and recent enough. A ring marks every notice naming your platform, dashed gold the one that should answer."
    detail={([args]) => <>day {String(args[1])} on<br />{(args[0] as Notice[]).length} notices</>}>
    <svg className="r9a-station" viewBox={'0 0 130 ' + height} role="img" aria-label={label}>
      <rect className={'r9a-board' + (!check ? '' : check.ok ? ' right' : ' missed')} x="3" y="2" width="83" height="27" rx="3" />
      <text className="r9a-soft" x="44.5" y="10">night train</text>
      <text className="r9a-call" x="44.5" y="23">{board}</text>
      {train === 'lamp' || train === 'dark' ? <g className={'r9a-' + train}>
        <path d="M108 29V14" />
        <circle cx="108" cy="10" r="5" />
      </g> : <g className={'r9a-loco ' + train}>
        <path d="M90 24v-10h12v-4h-2V7h8v3h-2v4h8V6h12v18z" />
        <circle cx="96" cy="25" r="3.6" />
        <circle cx="107" cy="25" r="3.6" />
        <circle cx="120" cy="25" r="3.6" />
      </g>}
      {rows.map((notice, i) => {
        const [day, official, place] = notice;
        const top = 34 + i * 12;
        const named = known && value === place;
        return <g key={i} className={usable(notice) ? 'r9a-note fresh' : 'r9a-note'}>
          <rect x="3" y={top} width="124" height="10.4" rx="2" />
          <text x="8" y={top + 7.2}>{i + 1}</text>
          <text className="r9a-start" x="14" y={top + 7.2}>day {day}</text>
          <text className="r9a-start" x="35" y={top + 7.2}>{official ? 'official' : 'unofficial'}</text>
          <text className="r9a-start" x="69" y={top + 7.2}>platform {place}</text>
          {day < minimum && <text className="r9a-end r9a-old" x="124" y={top + 7.2}>too old</text>}
          {check && !check.ok && i === best && <rect className="r9a-owes" x="1.6" y={top - 1.2} width="126.8" height="12.8" rx="3" />}
          {named && <rect className={'r9a-ring' + (check.ok ? ' right' : ' missed')} x="3" y={top} width="124" height="10.4" rx="2" />}
        </g>;
      })}
      {!notices.length && <text className="r9a-soft" x="65" y="41">the search found nothing</text>}
      <text className={silent ? 'r9a-owed' : 'r9a-soft'} x="65" y={height - 2}>
        {silent ? 'none qualifies, so say None' : 'only day ' + say(minimum) + ' or later counts'}
      </text>
    </svg>
  </Frame>;
}

/** Why the platform the spell named is not the answer. */
function fault(got: number, check: WorkshopCheck, fixture: Fixture) {
  const { notices, minimum, usable, best } = read(fixture);
  const named = notices.filter(notice => notice[2] === got);
  if (!named.length) return ' No notice says that.';
  const current = named.filter(usable);
  if (!current.length) {
    if (named.every(([day]) => day < minimum)) return ' Only a notice older than day ' + minimum + ' says that.';
    if (named.every(([, official]) => !official)) return ' Only an unofficial notice says that.';
    return ' No official notice from day ' + minimum + ' on says that.';
  }
  if (check.ok || best < 0) return '';
  return current.every(([day]) => day < notices[best][0]) ? ' That notice is older than the newest one.'
    : ' On a shared date, the notice listed first wins.';
}

export const express: Replay = {
  score: 'requests get an honest answer.',
  explain(index, cases, checks) {
    const check = checks[index];
    const value = check.value;
    if (!plain(value)) {
      return unusable(check, plain, 'a platform number or None');
    }
    const { notices, minimum, best, wanted } = read(cases[index]);
    const told = best < 0 ? 'No official notice is dated day ' + minimum + ' or later, so the honest answer is None.'
      : 'The newest official notice from day ' + minimum + ' on is dated day ' + notices[best][0] + ' and says platform ' + wanted + '.';
    if (check.ok) return told + (wanted === null ? ' Yours holds back.' : ' Yours agrees.');
    if (value === null) return told + ' Yours returned None, so the rider misses a train that is running.';
    return told + ' Yours says ' + say(value as number) + '.' + fault(value as number, check, cases[index]);
  },
  View: Station,
};
