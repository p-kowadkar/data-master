import { Note, answer, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { CaseCards } from '../../replay';
import './style.css';

type Trial = [string, number, number];

function read([[claimed, trials], wanted]: Fixture) {
  return { claimed: claimed as string[], trials: trials as Trial[], wanted: wanted as string[] };
}

/** The grounds the player's spell doubts, or undefined when it sent no list. */
function doubts(check?: WorkshopCheck) {
  const value = answer(check);
  // A set arrives here as a sorted list, so the type name has to rule it out.
  return Array.isArray(value) && !check?.actual?.startsWith('A value') ? value : undefined;
}

const listing = (names: string[]) => names.length < 2 ? names.join('')
  : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];

/** What the trials say about one listed ground. */
function record(ground: string, trials: Trial[]) {
  const trial = trials.find(row => row[0] === ground);
  return trial ? 'on ' + ground + ' the new map took ' + trial[1] + ' h and the old ' + trial[2] + ' h'
    : 'no trial ran on ' + ground;
}

function Poster(props: ReplayProps) {
  const { cases, checks, selected, select } = props;
  const { claimed, trials, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const got = doubts(check);
  const rows = claimed.map(ground => {
    const trial = trials.find(row => row[0] === ground);
    const doubted = got?.includes(ground);
    return { ground, trial, doubted, right: got && doubted === wanted.includes(ground) };
  });
  const elsewhere = trials.filter(row => !claimed.includes(row[0]));
  const extra = got?.filter(item => !claimed.includes(item as string)) ?? [];
  const height = 18 + 22 * Math.max(1, rows.length);
  const label = (claimed.length ? 'A poster says the new map is faster on ' + listing(claimed) + '. '
    : 'A poster that lists no ground. ')
    + rows.map(row => row.ground + ': ' + (row.trial ? 'new ' + row.trial[1] + ' h, old ' + row.trial[2] + ' h' : 'no trial ran')
      + (got ? row.doubted ? ', your spell doubts it' : ', your spell lets it stand' : '') + '. ').join('')
    + (check && !got ? 'Your spell sent back no list.' : '');
  return <div className="replay">
    <figure>
      <svg className="r0b-poster" viewBox={'0 0 128 ' + height} role="img" aria-label={label}>
        <rect className="r0b-paper" x=".5" y=".5" width="127" height={height - 1} rx="3" />
        <text className="r0b-title" x="64" y="11">“Faster on all of these!”</text>
        {!rows.length && <text x="64" y="30">No ground is listed.</text>}
        {rows.map((row, i) => {
          const y = 16 + 22 * i;
          const stamp = row.doubted === undefined ? '?' : row.doubted ? 'doubted' : 'stands';
          return <g key={i}>
            <rect className={'r0b-tile' + (row.doubted === undefined ? '' : row.doubted ? ' fogged' : ' charted')}
              x="4" y={y} width="44" height="19" rx="2" />
            {row.doubted === false && <path className="r0b-road" d={'M7 ' + (y + 16) + 'q9.5-3 19 0t19 0'} />}
            {row.doubted && <path className="r0b-mist" d={'M8 ' + (y + 4.5) + 'q5-3 10 0t10 0M24 ' + (y + 16) + 'q5-3 10 0t10 0'} />}
            <text className="r0b-name" x="26" y={y + 12}>{row.ground}</text>
            {row.trial ? <>
              <text x="71" y={y + 8}>new {row.trial[1]} h</text>
              <text x="71" y={y + 16}>old {row.trial[2]} h</text>
            </> : <>
              <text className="r0b-none" x="71" y={y + 8}>no trial</text>
              <text className="r0b-none" x="71" y={y + 16}>ran here</text>
            </>}
            <g className={'r0b-stamp tone-' + (row.right ? 'good' : check ? 'bad' : 'cool')}>
              <rect x="94" y={y + 3} width="30" height="13" rx="3" />
              <text x="109" y={y + 12}>{stamp}</text>
            </g>
          </g>;
        })}
      </svg>
      {elsewhere.length > 0 && <Note>Also tried, but not on the poster: {elsewhere.map(([ground, fresh, old]) =>
        ground + ' (new ' + fresh + ' h, old ' + old + ' h)').join(', ')}.</Note>}
      {extra.length > 0 && <Note>Your list also holds {show(extra, 40)}, not on the poster.</Note>}
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Posters" detail={fixture => {
        const { claimed, trials } = read(fixture);
        return <small>{claimed.join(', ') || 'no ground'}<br />{trials.length} {trials.length === 1 ? 'trial' : 'trials'}</small>;
      }} verdict={(fixture, check) => {
        const { claimed, wanted } = read(fixture);
        if (!check) return 'Doubt ' + wanted.length;
        if (check.ok) return 'Doubted ' + wanted.length;
        const got = doubts(check);
        if (!got) return 'No list';
        // Count only grounds the poster lists, so extras and repeats never read as doubts.
        const hit = claimed.filter(ground => got.includes(ground)).length;
        return got.length !== hit || hit === wanted.length ? 'Wrong list' : 'Doubted ' + hit;
      }} />
      {select && <p className="replay-key">A solid tile is one your spell lets the poster keep. A fogged tile is one it doubts.
        A teal stamp agrees with the trials, a coral one does not.</p>}
    </div>
  </div>;
}

export const footnote: Replay = {
  score: 'posters are footnoted right.',
  explain(index, cases, checks) {
    const check = checks[index];
    if (check.actual?.startsWith('A value')) {
      return 'Your spell sent back a' + check.actual.slice(1) + '. Return a list, in the poster’s order.';
    }
    const problem = unusable(check, Array.isArray, 'a list of grounds');
    if (problem) return problem;
    const { claimed, trials, wanted } = read(cases[index]);
    const got = check.value as unknown[];
    const truth = !claimed.length ? 'The poster lists no ground, so there is nothing to doubt.'
      : wanted.length ? 'The trials leave ' + listing(wanted) + ' unsupported.'
        : 'The new map ran and won on every listed ground, so none is in doubt.';
    if (check.ok) return truth + ' Your spell says the same.';
    const missed = wanted.find(ground => !got.includes(ground));
    if (missed) return truth + ' Your spell lets ' + missed + ' stand, though ' + record(missed, trials) + '.';
    const wrong = claimed.find(ground => !wanted.includes(ground) && got.includes(ground));
    if (wrong) return truth + ' Your spell doubts ' + wrong + ', though ' + record(wrong, trials) + '.';
    const extra = got.find(item => !claimed.includes(item as string));
    if (extra !== undefined) return truth + ' Your list also holds ' + show(extra, 14) + ', which the poster never listed.';
    return truth + (got.length > wanted.length ? ' Your list has the right names, but gives one more than once.'
      : ' Your list has the right names, but not in the poster’s order.');
  },
  View: Poster,
};
