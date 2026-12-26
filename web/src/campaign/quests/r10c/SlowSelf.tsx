import { Frame, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

const read = ([[target, online, tau], wanted]: Fixture) =>
  ({ target: target as number, online: online as number[], tau: tau as number, wanted: wanted as number[] });
/** A list of finite numbers, or undefined for anything else. */
const numbers = (value: unknown) => Array.isArray(value) && value.every(item => typeof item === 'number' && Number.isFinite(item))
  ? value as number[] : undefined;
const list = (values: number[]) => values.length > 6 ? values.slice(0, 6).map(say).join(', ') + ' and more' : values.map(say).join(', ');
const percent = (share: number) => say(share * 100) + '%';
const exact = (value: number) => String(value).replace('-', '−');
const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-8, 1e-7 * Math.max(Math.abs(a), Math.abs(b)));

function Trail(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { target, online, tau, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const got = numbers(check?.value);
  const nights = online.length;
  const values = [target, ...online, ...wanted];
  const least = Math.min(...values);
  const most = Math.max(...values);
  const low = least === most ? least - 1 : least;
  const high = least === most ? most + 1 : most;
  const x = (night: number) => nights ? 42 + night * (120 / nights) : 42;
  const y = (value: number) => 82 - 62 * (value - low) / (high - low);
  const pinned = (value: number) => Math.max(14, Math.min(88, y(value)));
  const grid = least === most ? [least] : [least, (least + most) / 2, most];
  const shown = got?.slice(0, nights) ?? [];
  const extra = got ? got.length - shown.length : 0;
  const outside = shown.some(value => y(value) !== pinned(value));
  const tone = !check ? 'cool' : check.ok ? 'good' : 'bad';
  // Nights where a wrong number is so close that its dot still sits on the ring.
  const slight = shown.flatMap((value, i) => !near(value, wanted[i]) && Math.abs(y(value) - y(wanted[i])) < 4 ? [i] : []);

  const said = !check ? '' : got ? ' Your spell gives ' + (got.length ? list(got) : 'an empty list') + '.'
    + (outside ? ' Some of those are off the chart.' : '') : ' Your spell gave no list of numbers.';
  const label = 'Tau is ' + say(tau) + '. The slow weight starts at ' + say(target) + '. '
    + (nights ? 'The quick weight on each night: ' + list(online) + '. The slow weight should read ' + list(wanted) + '.'
      : 'There are no nights, so the list should be empty.') + said;

  return <Frame {...props} label="Dreams" wide
    keys="Blue diamonds are the quick self on each night. Gold rings show where the slow self should be, and solid dots are yours. A number marks a miss too small to see, and an arrow means off the chart."
    detail={fixture => {
      const night = read(fixture);
      return <>tau {say(night.tau)}, from {say(night.target)}<br />quick {night.online.length ? night.online.map(say).join(' ') : 'none'}</>;
    }}>
    <svg className={'dream-trail tone-' + tone} viewBox="0 0 180 104" style={{ maxWidth: 520 }} role="img" aria-label={label}>
      <text className="dream-axis-name" x="3" y="8">weight</text>
      <text className="dream-tau" x="176" y="8">tau {say(tau)}</text>
      {extra > 0 && <text className="dream-extra" x="101" y="8">+{say(extra)} extra</text>}
      {grid.map((value, i) => <g key={i}>
        <path className="dream-grid" d={'M32 ' + y(value) + 'H174'} />
        <text className="dream-scale" x="29" y={y(value) + 2.3}>{say(value)}</text>
      </g>)}
      {!nights && <text x="101" y="72">no nights, so no new weights</text>}
      <text x={x(0)} y="99">start</text>
      {online.map((_, i) => <text key={i} x={x(i + 1)} y="99">night {i + 1}</text>)}
      {online.map((value, i) => <path key={i} className="dream-quick" d={'M' + x(i + 1) + ' ' + (y(value) - 4) + 'l4 4l-4 4l-4-4z'} />)}
      <path className="dream-truth" d={'M' + [target, ...wanted].map((value, i) => x(i) + ' ' + y(value)).join('L')} />
      {wanted.map((value, i) => <circle key={i} className="dream-ring" cx={x(i + 1)} cy={y(value)} r="4.4" />)}
      {shown.length > 0 && <path className="dream-yours" d={'M' + [target, ...shown].map((value, i) => x(i) + ' ' + pinned(value)).join('L')} />}
      {shown.map((value, i) => y(value) === pinned(value)
        ? <circle key={i} className="dream-mine" cx={x(i + 1)} cy={y(value)} r="2.6" />
        : <path key={i} className="dream-mine" d={'M' + x(i + 1) + ' ' + pinned(value) + (y(value) < 14 ? 'l3.4 5h-6.8z' : 'l3.4-5h-6.8z')} />)}
      <circle className="dream-start" cx={x(0)} cy={y(target)} r="2.6" />
      {/* Clear of both the dot and the ring, whichever reaches further. */}
      {slight.map(i => <text key={i} className="dream-miss" x={x(i + 1)}
        y={y(shown[i]) > 30 ? Math.min(y(shown[i]), y(wanted[i])) - 8 : Math.max(y(shown[i]), y(wanted[i])) + 12}>{say(shown[i])}</text>)}
    </svg>
  </Frame>;
}

export const slowSelf: Replay = {
  score: 'dreams are graded truly.',
  explain(index, cases, checks) {
    const { target, online, tau, wanted } = read(cases[index]);
    const check = checks[index];
    const problem = unusable(check, value => numbers(value) !== undefined, 'a list of numbers, one for each night');
    if (problem) return problem;
    const got = check.value as number[];
    const rule = 'With tau ' + say(tau) + ', the slow weight keeps ' + percent(tau) + ' of itself each night and takes '
      + percent(1 - tau) + ' from the quick one.';
    if (!online.length) return 'There are no nights here, so the list should be empty.'
      + (check.ok ? ' Yours is.' : ' Yours holds ' + got.length + (got.length === 1 ? ' number.' : ' numbers.'));
    if (check.ok) return rule + ' Yours reads ' + list(got) + ', just so.';
    if (got.length !== online.length) return rule + ' Your list holds ' + got.length + (got.length === 1 ? ' number' : ' numbers')
      + ' for ' + online.length + (online.length === 1 ? ' night.' : ' nights.');
    const i = got.findIndex((value, at) => !near(value, wanted[at]));
    if (i < 0) return rule + ' Yours reads ' + list(got) + '.';
    // Every night before this one agreed, so both slow selves stood at the same place.
    const before = i ? wanted[i - 1] : target;
    const moved = (got[i] - before) / (online[i] - before);
    // Two numbers can differ past the third decimal, so print them in full when the short form matches.
    const write = say(got[i]) === say(wanted[i]) ? exact : say;
    // A share of the gap says nothing when the number is only a little off, as after rounding.
    const telling = Number.isFinite(moved) && moved >= 0 && moved <= 1 && percent(moved) !== percent(1 - tau)
      && Math.abs(got[i] - wanted[i]) > .02 * Math.abs(wanted[i] - before);
    return rule + ' Night ' + (i + 1) + ' should read ' + write(wanted[i]) + ', but yours reads ' + write(got[i]) + '.'
      + (telling ? ' That covers ' + percent(moved) + ' of the gap to the quick weight, not ' + percent(1 - tau) + '.' : '');
  },
  View: Trail,
};
