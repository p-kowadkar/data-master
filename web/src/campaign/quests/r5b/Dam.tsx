import { Frame, Matrix, answer, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { close, fmt, isNumber, sum } from './shared';

type Layers = number[][];
const size = (values: number[]) => Math.sqrt(sum(values.map(x => x * x)));
const whole = (layers: Layers) => size(layers.map(size));
const vec = (values: number[]) => '[' + values.map(fmt).join(', ') + ']';
/** Two decimals, so a layer's entries fit in a narrow table. */
const brief = (values: number[]) => '[' + values.map(x => fmt(Math.round(x * 100) / 100)).join(', ') + ']';
/** One decimal above a thin bar. */
const over = (x: number) => !(Math.abs(x) < 1e4) ? 'huge' : say(x < 100 ? Math.round(x * 10) / 10 : Math.round(x));
const percent = (share: number) => fmt(Math.round(share * 1000) / 10) + '%';
const joined = (parts: string[]) => parts.length < 2 ? parts.join('') : parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
function read([args, wanted]: Fixture) {
  const [grads, limit] = args as [Layers, number];
  return { grads, limit, wanted: wanted as Layers, total: whole(grads) };
}
/** The spell's answer when it has one list per layer, each as long as the layer it came from. */
function shaped(value: unknown, like: Layers): Layers | undefined {
  return Array.isArray(value) && value.length === like.length && value.every((layer, i) =>
    Array.isArray(layer) && layer.length === like[i].length && layer.every(isNumber)) ? value as Layers : undefined;
}
const same = (a: number[], b: number[]) => a.every((x, i) => close(x, b[i]));
/** What comes out when every layer is measured and clipped on its own. */
const alone = (grads: Layers, limit: number) => grads.map(layer =>
  size(layer) > limit ? layer.map(g => g * limit / size(layer)) : layer);

/** Every layer's length and the whole update's length, before and after, against the dam. */
function Floodgate(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { grads, limit, wanted, total } = read(cases[selected]);
  const check = checks?.[selected];
  const mine = shaped(answer(check), grads);
  const sent = mine ? whole(mine) : NaN;
  const reach = Math.max(total, limit);
  const top = Math.max(reach, Math.min(sent || 0, reach * 2)) * 1.12;
  const height = (value: number) => Math.max(.6, 56 * Math.min(1, value / top));
  const wall = 76 - 56 * Math.min(1, limit / top);
  // Bars go under the dam line and their numbers over it, so the line never strikes a number out.
  const side = (left: number, layers: Layers, tone: string) => {
    const bars = [...layers.map((layer, i) => ({ x: left + i * 11, wide: 8, value: size(layer), name: 'L' + (i + 1), all: false })),
      { x: left + 38, wide: 15, value: whole(layers), name: 'all', all: true }];
    return {
      bars: <g className={'tone-' + tone}>{bars.map(bar => <rect key={bar.name} className={'r5b-wave' + (bar.all ? '' : ' layer')}
        x={bar.x} y={76 - height(bar.value)} width={bar.wide} height={height(bar.value)} />)}</g>,
      words: <g>{bars.map(bar => <g key={bar.name}>
        <text x={bar.x + bar.wide / 2} y="82">{bar.name}</text>
        <text className="r5b-value" x={bar.x + bar.wide / 2} y={74.500 - height(bar.value)}>{over(bar.value)}</text>
      </g>)}</g>,
    };
  };
  const before = side(6, grads, total > limit ? 'bad' : 'cool');
  const after = mine && side(70, mine, check!.ok ? 'good' : 'bad');
  const lengths = (layers: Layers) => layers.map((layer, i) => 'layer ' + (i + 1) + ' is ' + fmt(size(layer))).join(', ');
  const label = 'A dam of height ' + say(limit) + '. Before clipping, ' + lengths(grads) + ' and the whole gradient is ' + fmt(total)
    + ', ' + (total > limit ? 'over' : 'within') + ' the dam. '
    + (mine ? 'After your spell, ' + lengths(mine) + ' and the whole gradient is ' + fmt(sent) + '.'
      : check ? 'Your answer has no layers to draw.' : 'Cast to see your side.');
  const rows: { name: string; layers?: Layers }[] = [{ name: 'before', layers: grads },
    ...(check ? [{ name: 'yours', layers: mine }, { name: 'needed', layers: wanted }, { name: 'kept' }] : [])];
  return <Frame {...props} label="Signals" wide={false}
    keys="Thin bars are layer lengths, the thick bar is the whole gradient and the dashed line is the dam. Kept is how long each layer is now, against before."
    detail={fixture => <>{read(fixture).grads.map(vec).join(' ')}<br />dam {say(read(fixture).limit)}</>}>
    <svg className="r5b-dam" viewBox="0 0 130 93" role="img" aria-label={label}>
      <rect className="r5b-night" x=".5" y=".5" width="129" height="92" rx="4" />
      <text className="r5b-title" x="34" y="9">the wave</text>
      <text className="r5b-title" x="97" y="9">after your spell</text>
      <path className="r5b-split" d="M65 4V84" />
      {before.bars}
      {after ? after.bars : <text className="r5b-title" x="97" y="52">{check ? '?' : 'not cast'}</text>}
      <path className="r5b-wall" d={'M4 ' + wall + 'H126'} />
      {before.words}
      {after && after.words}
      <text className="r5b-limit" x="65" y="89.500">dam {say(limit)}</text>
    </svg>
    <div className="r5b-layers">
      <Matrix label={'Each layer’s gradient' + (check ? ', your clipped layer, the needed layer and the share of its length you kept. ' : '. ')
        + grads.map((layer, i) => 'Layer ' + (i + 1) + ': ' + vec(layer)
          + (check ? ', yours ' + (mine ? vec(mine[i]) + ', kept ' + (size(layer) ? percent(size(mine[i]) / size(layer)) : 'nothing to keep') : 'missing')
            + ', needed ' + vec(wanted[i]) : '') + '.').join(' ')}
        rows={rows.map(row => row.name)} cols={grads.map((_, i) => 'L' + (i + 1))}
        cells={rows.map(row => grads.map((layer, i) => {
          if (row.name === 'kept') return { text: mine && size(layer) ? percent(size(mine[i]) / size(layer)) : '·', tone: 'dim' as const, shade: .2 };
          if (!row.layers) return { text: '?', tone: 'dim' as const, shade: .2 };
          return { text: brief(row.layers[i]), shade: row.name === 'yours' ? .55 : .2,
            tone: row.name !== 'yours' ? 'dim' as const : same(row.layers[i], wanted[i]) ? 'good' as const : 'bad' as const };
        }))} />
    </div>
  </Frame>;
}

export const dam: Replay = {
  score: 'signals tamed.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { grads, limit, total } = read(cases[index]);
    const problem = unusable(check, value => !!shaped(value, grads), 'one list per layer, each as long as the layer it came from');
    if (problem) return problem;
    const mine = shaped(check.value, grads)!;
    const truth = total > limit
      ? 'The whole gradient has length ' + fmt(total) + ', over the limit ' + say(limit) + ', so every entry in every layer is multiplied by '
        + say(limit) + ' / ' + fmt(total) + '.'
      : 'The whole gradient has length ' + fmt(total) + ', within the limit ' + say(limit) + ', so nothing should change.';
    if (check.ok) return truth + ' Yours does exactly that.';
    const kept = grads.flatMap((layer, i) => size(layer) ? [size(mine[i]) / size(layer)] : []);
    const uneven = total > limit && kept.some(share => !close(share, kept[0]));
    const separate = total > limit && alone(grads, limit).every((layer, i) => same(mine[i], layer));
    const length = ' Yours comes out with length ' + fmt(whole(mine));
    return truth + length + (separate ? ', which matches clipping each layer on its own.'
      : !uneven && close(whole(mine), Math.min(total, limit)) ? ', which is right, but some entries differ from the needed ones.' : '.')
      + (uneven ? ' Your layers came out at ' + joined(kept.map(percent)) + ' of their old lengths, so the gradient points a new way.' : '');
  },
  View: Floodgate,
};
