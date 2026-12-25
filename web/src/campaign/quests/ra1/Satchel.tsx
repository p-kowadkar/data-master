import { Tokens, show, unusable } from '../../kit';
import type { Chip, Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Layout, clip, plural } from './shared';

const read = ([[notes], wanted]: Fixture) => ({ notes: notes as string[], wanted: wanted as string[] });
const packed = (check?: WorkshopCheck) => Array.isArray(check?.value) && check.actual?.startsWith('[')
  ? check.value as unknown[] : undefined;

// An illustrative model of the U-shaped result, taken from the lesson's formula. It is not a measurement.
const recall = (p: number) => .55 + .42 * (.8 * (2 * p - 1) ** 2 + .2 * Math.max(0, 1 - p));
const across = (p: number) => 10 + 108 * p;
const up = (p: number) => 11 + (1 - recall(p)) / .45 * 52;
const place = (i: number, count: number) => count > 1 ? i / (count - 1) : 0;
const CURVE = Array.from({ length: 41 }, (_, i) => (i ? 'L' : 'M') + across(i / 40) + ' ' + up(i / 40)).join('');
const SHOWN = 12;

function TornSatchel(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { notes, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const mine = packed(check);
  const drawn = mine?.slice(0, SHOWN);
  const radius = drawn && drawn.length > 8 ? 4.4 : 6.2;
  const rank = (item: unknown) => typeof item === 'string' ? notes.indexOf(item) + 1 : 0;
  const name = (item: unknown) => typeof item === 'string' ? clip(item, 10) : show(item, 10);
  const state = !check ? ' The ' + plural(notes.length, 'note') + ' are not packed yet.'
    : !mine ? ' Your spell did not send back a list, so nothing is packed.'
      : ' Your order, start to end: ' + (drawn!.map(item => name(item) + (rank(item) ? ' (importance ' + rank(item) + ')' : ' (not a note)')).join(', ') || 'empty') + '.';
  const chips: Chip[] = (drawn ?? notes).map((item, i) => ({
    text: name(item), sub: rank(item) ? '#' + rank(item) : '?',
    tone: !mine ? 'cool' : item === wanted[i] ? 'good' : 'bad',
  }));
  return <Layout {...props} label="Satchels" detail={fixture => <>{plural(read(fixture).notes.length, 'note')}</>}
    verdict={(_, result) => !result ? 'to pack' : result.ok ? 'packed'
      : packed(result) ? 'mispacked' : 'No list'}
    keys="Numbers are importance, 1 matters most. The curve is a simple model of how well each place gets read, not a measurement.">
    <svg className="ra1-art" viewBox="0 0 128 80" role="img"
      aria-label={'A curve of recall along the context: high at the start, low in the middle, high again at the end.' + state}>
      <path className="ra1-axis" d="M4 68H124" />
      <path className="ra1-axis ra1-middle" d={'M' + across(.5) + ' 12V68'} />
      <path className="ra1-curve" d={CURVE} />
      <text x={across(.5)} y="7">how well it is read</text>
      <text x="14" y="76">start</text>
      <text x={across(.5)} y="76">middle</text>
      <text x="116" y="76">end</text>
      {!mine && notes.slice(0, SHOWN).map((_, i) =>
        <circle key={i} className="ra1-slot" cx={across(place(i, notes.length))} cy={up(place(i, notes.length))} r="5.4" />)}
      {drawn?.map((item, i) => {
        const p = place(i, drawn.length);
        return <g key={i} className={'ra1-note tone-' + (item === wanted[i] ? 'good' : 'bad')}
          transform={'translate(' + across(p) + ' ' + up(p) + ')'}>
          <circle r={radius} />
          <text y="2.5">{rank(item) || '?'}</text>
        </g>;
      })}
    </svg>
    <Tokens label={(mine ? 'Your satchel, start to end: ' : 'Notes to pack, most important first: ')
      + ((drawn ?? notes).map(name).join(', ') || 'none') + '.'}
      rows={[{ name: mine ? 'your satchel, start to end' : 'to pack, most important first', items: chips, empty: 'no notes' }]} />
    {mine && mine.length > SHOWN && <p className="kit-note">Only the first {SHOWN} of {mine.length} entries are drawn.</p>}
  </Layout>;
}

export const satchel: Replay = {
  score: 'satchels are packed right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, () => !!packed(check), 'a list of the notes');
    if (problem) return problem;
    const { notes, wanted } = read(cases[index]);
    const count = notes.length;
    const truth = !count ? 'With no notes, the satchel stays empty.'
      : count === 1 ? 'A single note, “' + notes[0] + '”, simply goes in.'
        : '“' + notes[0] + '” goes first and “' + notes[1] + '”, second in importance, goes last.';
    if (check.ok) return truth + ' Yours is packed that way.';
    const mine = packed(check)!;
    if (mine.length !== count) return truth + ' Yours holds ' + mine.length + (mine.length === 1 ? ' entry' : ' entries') + ', not ' + count + '.';
    const stray = mine.findIndex(item => typeof item !== 'string' || !notes.includes(item));
    if (stray >= 0) return truth + ' Yours holds ' + show(mine[stray], 14) + ', which is not one of the notes.';
    const second = notes[1];
    if (count > 1 && mine[count - 1] !== second) {
      const at = mine.indexOf(second);
      return truth + (at < 0 ? ' Yours leaves “' + second + '” out.' : ' Yours put it at place ' + (at + 1) + ' of ' + count + '.');
    }
    const off = wanted.findIndex((note, i) => mine[i] !== note);
    return truth + ' At place ' + (off + 1) + ' yours has ' + show(mine[off], 14) + ' where “' + wanted[off] + '” belongs.';
  },
  View: TornSatchel,
};
