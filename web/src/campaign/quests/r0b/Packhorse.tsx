import type { CSSProperties } from 'react';
import { Frame, Lanes, Note, answer, num, say, unusable } from '../../kit';
import type { Block, Fixture, Replay, ReplayProps } from '../../kit';
import './style.css';

/** What training packs before the first example: each of these is the size of the weights. */
const COPIES = ['w', 'g', 'm', 'v'];
/** The narrowest share of the lane whose block still has room for a letter or a number. */
const ROOM = .045;

function read([[capacity, weights, perItem], wanted]: Fixture) {
  return { capacity: Number(capacity), weights: Number(weights), perItem: Number(perItem), wanted: Number(wanted) };
}
const examples = (count: number) => say(count) + (count === 1 ? ' example' : ' examples');

/** What the player's batch does to the pack, in words. */
function weigh(fixture: Fixture, batch: number) {
  const { capacity, weights, perItem } = read(fixture);
  const state = COPIES.length * weights;
  if (batch < 0) return 'A batch of ' + say(batch) + ' cannot travel.';
  if (batch === 0 && state > capacity) {
    return 'The instrument alone takes ' + say(state) + ' units and the pack holds ' + say(capacity)
      + ', so it cannot be taught in this pack.';
  }
  const load = state + batch * perItem;
  return 'Your batch of ' + examples(batch) + ' makes a load of ' + say(load) + ' units, '
    + (load > capacity ? say(load - capacity) + ' over the limit.' : say(capacity - load) + ' to spare.')
    + (Number.isInteger(batch) ? '' : ' Examples only travel whole.');
}

function Pack(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const fixture = cases[selected];
  const { capacity, weights, perItem } = read(fixture);
  const check = checks?.[selected];
  const batch = num(answer(check));
  const state = COPIES.length * weights;
  const load = state + (batch > 0 ? batch * perItem : 0);
  // The lane stretches to hold an overload, up to a point, so each example can still be counted.
  const max = Math.max(1, capacity * 1.4, state * 1.05, Math.min(load * 1.04, capacity * 2.5));
  const mood = check?.ok ? 'good' : 'bad';
  const bundled = weights / max < ROOM;
  const copies: Block[] = bundled ? [{ start: 0, span: state, text: '×4', tone: 'cool' }]
    : COPIES.map((text, i) => ({ start: i * weights, span: weights, text, tone: i ? 'cool' : 'plain' }));
  const items: Block[] = !(batch > 0) ? []
    : Number.isInteger(batch) && batch <= 12 && load <= max && perItem / max >= ROOM
      ? Array.from({ length: batch }, (_, i) => ({ start: state + i * perItem, span: perItem, text: i + 1, tone: mood }))
      : [{ start: state, span: batch * perItem, text: examples(batch), tone: mood }];
  const told = !check ? 'Each example in the batch adds ' + say(perItem) + ' units.'
    : Number.isNaN(batch) ? 'Your spell sent back no batch size.' : weigh(fixture, batch);
  return <Frame {...props} wide label="Packs"
    detail={([args]) => <>pack {say(Number(args[0]))}<br />weights {say(Number(args[1]))}, each {say(Number(args[2]))}</>}>
    <div className="r0b-pack" style={{ '--limit': capacity / max * 100 + '%' } as CSSProperties}>
      <Lanes unit=" units" max={max} marks={[{ at: capacity, text: 'pack limit' }]}
        label={'A pack that holds ' + say(capacity) + ' units. Weights, gradients and two Adam averages take '
          + say(weights) + ' units each, ' + say(state) + ' in all. ' + told}
        lanes={[{ name: 'your load', blocks: [...copies, ...items] }]} />
    </div>
    <p className="kit-note r0b-legend">{bundled ? '×4: weights, gradients and both Adam averages'
      : 'w weights · g gradients · m, v Adam’s averages'} · then your examples. Hatching is past the limit.</p>
    <Note>{told}</Note>
  </Frame>;
}

export const packhorse: Replay = {
  score: 'packs are loaded right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => !Number.isNaN(num(value)), 'a whole number of examples');
    if (problem) return problem;
    const { capacity, weights, perItem, wanted } = read(cases[index]);
    const state = COPIES.length * weights;
    const truth = 'Weights, gradients and two Adam averages are ' + say(weights) + ' units each, ' + say(state) + ' in all. '
      + (state > capacity ? 'That is more than the ' + say(capacity) + ' unit pack holds, so the batch is 0.'
        : 'So a ' + say(capacity) + ' unit pack has room for ' + examples(wanted) + ' of ' + say(perItem) + ' units.');
    if (check.ok) return truth + ' Your spell packs just that.';
    const batch = num(check.value);
    return truth + (batch < 0 ? ' Yours says ' + say(batch) + ', and a batch cannot go below 0.'
      : !Number.isInteger(batch) ? ' Yours says ' + say(batch) + ', and examples only travel whole.'
        : batch > wanted ? ' Yours says ' + say(batch) + ', a load of ' + say(state + batch * perItem) + ' units that will not fit.'
          : ' Yours says ' + say(batch) + ', which leaves room unused.');
  },
  View: Pack,
};
