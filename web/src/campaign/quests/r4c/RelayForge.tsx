import type { Fixture } from '../../../workshop/exercises';
import { Frame, Tokens, show, unusable } from '../../kit';
import type { Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { hair, near } from './near';

const parts = ([[x, relays]]: Fixture) => ({ x: x as number[], relays: relays as number[][] });
const silent = (weights: number[]) => weights.every(weight => weight === 0);
const fits = (got: unknown[] | undefined, want: number[]) => !!got && got.length === want.length && want.every((value, i) => near(got[i], value));
/** Every entry is right, or wrong by too little to print. */
const close = (got: unknown[] | undefined, want: number[]) => !!got && got.length === want.length
  && want.every((value, i) => near(got[i], value) || hair(got[i], value));
const made = (check?: WorkshopCheck) => Array.isArray(check?.value) ? check.value as unknown[] : undefined;
/** Squeezes a long number list into its column, so neighbours never run together. */
const fit = (text: string, glyph: number, room: number) => text.length * glyph > room
  ? { textLength: room, lengthAdjust: 'spacingAndGlyphs' as const } : {};

/** The signal as it arrives and after each relay, for a block that keeps the stream. */
function stream(fixture: Fixture) {
  const { x, relays } = parts(fixture);
  const path = [x];
  for (const weights of relays) {
    const last = path[path.length - 1];
    const rms = Math.sqrt(last.reduce((sum, value) => sum + value * value, 0) / last.length);
    path.push(last.map((value, i) => value + weights[i] * value / rms));
  }
  return path;
}

/** The same path from the player's spell, cast with no relays, then one, then two. */
function carried(index: number, cases: Fixture[], checks?: WorkshopCheck[], painted?: WorkshopCheck[]) {
  const count = parts(cases[index]).relays.length + 1;
  if (!checks) return Array.from({ length: count }, () => undefined);
  const from = cases.slice(0, index).reduce((sum, fixture) => sum + parts(fixture).relays.length + 1, 0);
  return Array.from({ length: count }, (_, i) => made(painted ? painted[from + i] : i === count - 1 ? checks[index] : undefined));
}

function Stream(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const { x, relays } = parts(cases[selected]);
  const want = stream(cases[selected]);
  const got = carried(selected, cases, checks, painted);
  const column = 112 / want.length;
  const bar = Math.min(8, (column - 10) / Math.max(1, x.length));
  const top = Math.max(1, ...want.flat().map(Math.abs));
  // The tallest right bar stops short of the edge, so that one grown too far shows.
  const block = (value: unknown) => {
    if (typeof value !== 'number') return undefined;
    const height = 22 * Math.max(-1.45, Math.min(1.45, value / top));
    return { y: 44 - Math.max(0, height), height: Math.max(.8, Math.abs(height)) };
  };
  const label = 'Signal ' + show(x, 40) + ' meets ' + (relays.length
    ? relays.length + (relays.length === 1 ? ' relay, weights ' : ' relays, weights ') + relays.map(weights => show(weights, 40)).join(' then ')
    : 'no relays') + '. The stream should read ' + want.map(stage => show(stage, 40)).join(', then ') + '.'
    + (checks ? ' Yours reads ' + got.map(stage => stage ? show(stage, 40) : 'no list').join(', then ') + '.' : '');
  return <Frame {...props} label="Signals"
    detail={([args]) => <>{show(args[0], 18)}<br />{(args[1] as number[][]).length} {(args[1] as number[][]).length === 1 ? 'relay' : 'relays'}</>}
    keys="Each bar is one entry of the signal and each diamond is a relay. Pale outlines show where the bars should be.">
    <svg className="r4c-stream" viewBox="0 0 120 92" role="img" aria-label={label}>
      <path className="r4c-rail" d="M4 44H116" />
      {want.map((stage, s) => {
        const middle = 4 + column * (s + .5);
        const left = middle - bar * stage.length / 2;
        const right = fits(got[s], stage);
        const wide = column > 40;
        const mine = !checks ? show(stage, wide ? 17 : 13) : got[s] ? show(got[s], wide ? 17 : 13) : '?';
        const under = close(got[s], stage) ? 'a hair off' : 'want ' + show(stage, wide ? 15 : 11);
        return <g key={s} className={!checks ? 'tone-cool' : right ? 'tone-good' : 'tone-bad'}>
          <text className="r4c-stage" x={middle} y="7">{s ? 'after ' + s : 'no relay'}</text>
          {stage.map((value, i) => {
            const drawn = block(checks ? got[s]?.[i] : s ? undefined : value);
            const goal = block(value)!;
            return <g key={i}>
              {drawn && <rect className="r4c-bar" x={left + bar * i + .7} width={bar - 1.4} {...drawn} />}
              <rect className="r4c-goal" x={left + bar * i + .3} width={bar - .6} {...goal} />
            </g>;
          })}
          <text className="r4c-value" x={middle} y="82" {...fit(mine, 3.3, column - 2)}>{mine}</text>
          {checks && !right && <text x={middle} y="89" {...fit(under, 2.8, column - 2)}>{under}</text>}
          {s > 0 && <path className="r4c-relay" d={'M' + (4 + column * s - 3.5) + ' 44l3.5-4 3.5 4-3.5 4z'} />}
        </g>;
      })}
    </svg>
    <Tokens label={'Relays: ' + (relays.length ? relays.map(weights => silent(weights) ? 'silent' : 'weights ' + show(weights, 40)).join(', ') : 'none') + '.'}
      rows={[{
        name: 'relay weights',
        items: relays.map((weights, i) => ({
          text: show(weights, 26), sub: 'relay ' + (i + 1) + (silent(weights) ? ', silent' : ''), tone: silent(weights) ? 'dim' : 'warm',
        })),
        empty: 'no relays on this line',
      }]} />
  </Frame>;
}

export const relayForge: Replay = {
  score: 'signals arrived right.',
  samples: cases => cases.flatMap(fixture => {
    const { x, relays } = parts(fixture);
    return Array.from({ length: relays.length + 1 }, (_, count) => [x, relays.slice(0, count)]);
  }),
  explain(index, cases, checks, painted) {
    const problem = unusable(checks[index], Array.isArray, 'the signal as a list of numbers');
    if (problem) return problem;
    const { x, relays } = parts(cases[index]);
    const want = stream(cases[index]);
    const end = show(want[want.length - 1], 40);
    const sent = checks[index].value as unknown[];
    if (checks[index].ok) {
      if (!relays.length) return 'No relays this time, so ' + end + ' comes out as it went in.';
      if (relays.every(silent)) return (relays.length === 1 ? 'The relay stays' : 'Every relay stays') + ' silent and ' + end + ' rides through untouched.';
      return 'The signal arrives as ' + end + ': each relay added its update on top of what came in.';
    }
    if (sent.length !== x.length) return 'The signal has ' + x.length + (x.length === 1 ? ' entry' : ' entries') + ', so ' + x.length + ' should come out. Yours sent ' + sent.length + '.';
    if (close(sent, want[want.length - 1])) return 'Your signal matches to three decimals but is not exact. Look for a tiny extra number, such as an epsilon, in your root mean square.';
    if (!relays.length) return 'With no relays, ' + end + ' should come out as it went in. Yours sent ' + show(sent, 40) + '.';
    const got = carried(index, cases, checks, painted);
    const slip = want.findIndex((stage, i) => i > 0 && !!got[i] && !fits(got[i], stage));
    if (slip < 0) return 'The signal should arrive as ' + end + '. Yours arrived as ' + show(sent, 40) + '.';
    const before = show(want[slip - 1], 40);
    const after = show(want[slip], 40);
    const mine = show(got[slip], 40);
    return silent(relays[slip - 1])
      ? 'Relay ' + slip + ' is silent, so ' + before + ' should pass through untouched. Yours came out as ' + mine + '.'
      : 'Relay ' + slip + ' should turn ' + before + ' into ' + after + '. Yours turned it into ' + mine + '.';
  },
  View: Stream,
};
