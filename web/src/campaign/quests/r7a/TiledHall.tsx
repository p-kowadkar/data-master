import { Frame, answer, num, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

type Tile = [number[], number[]];
const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-8, 1e-7 * Math.abs(b));
/** A number short enough for a drawing, however large a spell makes it. */
const fmt = (x: number) => !Number.isFinite(x) ? '?' : Math.abs(x) >= 1e6 ? x.toExponential(1).replace(/-/g, '−') : say(x);
const plural = (count: number, noun: string) => count + ' ' + noun + (count === 1 ? '' : 's');

function read([args, wanted]: Fixture) {
  const [kept, tiles] = args as [[number, number, number], Tile[]];
  const [peak0, total0, blend0] = kept;
  let [peak, total] = kept;
  const steps = tiles.map(([scores, values], j) => {
    const before = peak;
    const top = Math.max(...scores);
    peak = Math.max(peak, top);
    // How much of the reading still comes from everything before this tile.
    const old = total * Math.exp(before - peak);
    total = old + scores.reduce((sum, s) => sum + Math.exp(s - peak), 0);
    return { scores, values, before, top, peak, old: old / total, need: (wanted as number[])[j] };
  });
  return { peak0, reads0: blend0 / total0, steps };
}
/** The readings a spell would send if it never looked at what was kept. */
function newOnly(steps: ReturnType<typeof read>['steps']) {
  return steps.map((_, j) => {
    const scores = steps.slice(0, j + 1).flatMap(step => step.scores);
    const values = steps.slice(0, j + 1).flatMap(step => step.values);
    const top = Math.max(...scores);
    const weights = scores.map(s => Math.exp(s - top));
    return weights.reduce((sum, w, i) => sum + w * values[i], 0) / weights.reduce((sum, w) => sum + w, 0);
  });
}
/** The readings the spell sent. A set arrives as a list too, so the type name has to rule it out. */
const sent = (check?: WorkshopCheck) => {
  const value = check?.actual?.startsWith('A value') ? undefined : answer(check);
  return Array.isArray(value) ? value.map(num) : undefined;
};

function Hall(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { peak0, reads0, steps } = read(cases[selected]);
  const check = checks?.[selected];
  const got = sent(check);
  const wide = Math.min(45, 90 / steps.length);
  const x = (j: number) => 34 + j * wide;
  const squeeze = (text: string, room: number) => text.length * 2.9 > room ? room : undefined;
  const line = (text: string, middle: number, y: number, room: number, style?: string) =>
    <text className={style} x={middle} y={y} textLength={squeeze(text, room)} lengthAdjust="spacingAndGlyphs">{text}</text>;
  const reply = !check ? plural(steps.length, 'tile') + ' to read' : !got ? 'no list of readings came back'
    : check.ok ? 'every tile read right' : got.length !== steps.length ? plural(got.length, 'reading') + ' for ' + plural(steps.length, 'tile')
      : 'the hall reads it wrong';
  const label = 'Kept from the tiles already gone: peak ' + fmt(peak0) + ', reading ' + fmt(reads0) + '. '
    + steps.map((step, j) => 'Tile ' + (j + 1) + ': scores ' + step.scores.map(fmt).join(', ') + ', values ' + step.values.map(fmt).join(', ')
      + '. Highest score so far ' + fmt(step.peak) + ', reading needed ' + fmt(step.need) + ', of which ' + Math.round(step.old * 100)
      + '% comes from before this tile.' + (!check ? '' : !got || j >= got.length ? ' Yours sent none.' : ' Yours reads ' + fmt(got[j]) + '.')).join(' ')
    + (check ? '' : ' Not cast yet.');

  return <Frame {...props} label="Halls"
    keys="Each bar is one reading: grey is the share from every score before this tile, gold is the tile’s own. Below it, the reading needed and yours."
    detail={([args]) => <>kept peak {fmt((args[0] as number[])[0])}<br />scores {(args[1] as Tile[]).map(([scores]) => scores.map(fmt).join(' ')).join(' | ')}</>}>
    <svg className="r7a-hall" viewBox="0 0 130 84" role="img" aria-label={label}>
      <text className="r7a-start" x="6" y="7">kept</text>
      <g className="r7a-gone">
        <rect x="6.6" y="10" width="25" height="19" rx="2" />
        {line('peak ' + fmt(peak0), 19.1, 17.5, 22)}
        {line('reads ' + fmt(reads0), 19.1, 26, 22)}
      </g>
      {['top so far', 'old, new', 'needed', 'yours'].map((name, row) =>
        <text key={name} className="r7a-start" x="6" y={[38, 48, 58, 67][row]}>{name}</text>)}
      {steps.map((step, j) => {
        const mid = x(j) + wide / 2;
        const right = !!got && close(got[j] ?? NaN, step.need);
        const long = wide - 6;
        return <g key={j}>
          <text x={mid} y="7">tile {j + 1}</text>
          <g className="r7a-tile">
            <rect x={x(j) + .6} y="10" width={wide - 1.2} height="19" rx="2" />
            {line('s ' + step.scores.map(fmt).join(' '), mid, 17.5, wide - 4)}
            {line('v ' + step.values.map(fmt).join(' '), mid, 26, wide - 4, 'r7a-worth')}
          </g>
          {line(fmt(step.peak), mid, 38, wide - 4)}
          <rect className="r7a-old-share" x={x(j) + 3} y="43" width={long * step.old} height="6" />
          <rect className="r7a-new-share" x={x(j) + 3 + long * step.old} y="43" width={long * (1 - step.old)} height="6" />
          {line(fmt(step.need), mid, 58, wide - 4)}
          {line(!check ? '·' : !got || j >= got.length ? '?' : fmt(got[j]), mid, 67, wide - 4, !check ? '' : right ? 'r7a-hit' : 'r7a-miss')}
        </g>;
      })}
      <text className={'r7a-reply' + (check ? check.ok ? ' right' : ' missed' : '')} x="65" y="79">{reply}</text>
    </svg>
  </Frame>;
}

export const hall: Replay = {
  score: 'halls are read right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, () => !!sent(check), 'a list with one reading for each tile');
    if (problem) return problem;
    const { peak0, steps } = read(cases[index]);
    const got = sent(check)!;
    if (check.ok) return 'Each reading covers every score so far, the old tiles and the new.';
    if (got.length !== steps.length) {
      return 'There ' + (steps.length === 1 ? 'is ' : 'are ') + plural(steps.length, 'tile') + ', and yours sends ' + plural(got.length, 'reading')
        + '. Send one after each tile.';
    }
    const j = steps.findIndex((step, i) => !close(got[i], step.need));
    if (j < 0) return 'The readings are right. Send them back as one plain list of numbers.';
    const { before, top, need } = steps[j];
    const told = 'After tile ' + (j + 1) + ' the reading should be ' + say(need) + ', and yours is ' + fmt(got[j]) + '. ';
    const alone = newOnly(steps);
    if (steps.every((_, i) => close(got[i], alone[i]))) return told + 'Yours covers the new tiles only. The kept ones, with their peak of ' + say(peak0) + ', still count.';
    if (top < before) return told + 'This tile’s top score is ' + say(top) + ', and the highest so far is still ' + say(before) + '.';
    if (top > before) return told + 'This tile raises the peak from ' + say(before) + ' to ' + say(top) + ', and the old total and blend were measured against ' + say(before) + '.';
    return told + 'The peak stays at ' + say(before) + ' here, so the old total and blend stay as they are.';
  },
  View: Hall,
};
