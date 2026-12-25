import type { Fixture } from '../../../workshop/exercises';
import { Frame, say, show, unusable } from '../../kit';
import type { Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { hair, near } from './near';

type Unit = [number, number, number];

const parts = ([[tokens, units]]: Fixture) => ({ tokens: tokens as number[], units: units as Unit[] });
const blow = (x: number, units: Unit[]) => units.reduce((sum, [w, b, v]) => sum + v * Math.max(0, w * x + b), 0);
/** The list the spell sent back, one entry per token if it is right. */
const made = (check?: WorkshopCheck) => Array.isArray(check?.value) ? check.value as unknown[] : undefined;
const together = (items: number[]) => items.map(say).join(', ');
const entry = (items: unknown[] | undefined, i: number) => !items ? '?' : i < items.length ? show(items[i], 8) : 'none';
const under = (got: unknown, wanted: number) => near(got, wanted) ? 'true' : hair(got, wanted) ? 'a hair off' : 'want ' + say(wanted);

/** "Token 3" and "glass 7", or their plurals. */
function names(tokens: number[], glasses: number[]) {
  const one = tokens.length === 1;
  return { one, tokens: (one ? 'Token ' : 'Tokens ') + together(tokens), glasses: (one ? 'glass ' : 'glasses ') + together(glasses) };
}

/** The same line with one token changed, enough to change that token's own glass. */
function tap(fixture: Fixture) {
  const { tokens, units } = parts(fixture);
  if (!tokens.length) return { at: -1, tokens };
  const at = tokens.length > 2 ? 1 : 0;
  const step = [1, 2, -2, -1, 4, -4, 8].find(by => blow(tokens[at] + by, units) !== blow(tokens[at], units)) ?? 1;
  return { at, tokens: tokens.map((x, i) => i === at ? x + step : x) };
}

/** Which glasses changed when one token was tapped. Undefined where the spell made no glass. */
function ripple(index: number, cases: Fixture[], checks?: WorkshopCheck[], painted?: WorkshopCheck[]) {
  const { tokens } = parts(cases[index]);
  const before = made(checks?.[index]);
  const after = made(painted?.[index]);
  const tapped = tap(cases[index]);
  if (!before || !after || tapped.at < 0) return undefined;
  return { ...tapped, moved: tokens.map((_, i) => before[i] === undefined && after[i] === undefined ? undefined : !near(after[i], before[i])) };
}

function Glassworks(props: ReplayProps) {
  const { cases, checks, painted, selected } = props;
  const { tokens, units } = parts(cases[selected]);
  const wanted = cases[selected][1] as number[];
  const got = made(checks?.[selected]);
  const tapped = ripple(selected, cases, checks, painted);
  const width = 116 / Math.max(1, tokens.length);
  const across = (i: number) => 2 + width * (i + .5);
  const top = Math.max(1, ...wanted.map(Math.abs));
  const widest = Math.max(3, Math.min(13, width / 2 - 2));
  // The right glass stops short of the widest one, so that a glass blown too big shows.
  const radius = (value: unknown) => typeof value === 'number'
    ? Math.min(widest, 2 + (widest * .72 - 2) * Math.sqrt(Math.abs(value) / top)) : 0;
  const below = [...wanted, ...got ?? []].some(value => typeof value === 'number' && value < 0);
  const moved = tapped?.moved.flatMap((yes, i) => yes ? [i + 1] : []) ?? [];
  const named = names(tokens, wanted);
  const label = (tokens.length ? named.tokens + ' should leave as ' + named.glasses + '.' : 'No tokens, so no glass.')
    + (checks ? ' Your spell sent back ' + (got ? show(got, 60) : 'no list') + '.' : ' Cast to see your glass.')
    + (tapped ? ' Tapping token ' + (tapped.at + 1) + ' from ' + say(tokens[tapped.at]) + ' to ' + say(tapped.tokens[tapped.at])
      + (moved.length ? ' moved glass ' + moved.join(' and ') + '.' : ' moved no glass.') : '');
  return <Frame {...props} label="Lines of travelers"
    detail={([args]) => <>tokens {show(args[0], 18)}<br />{(args[1] as Unit[]).length} {(args[1] as Unit[]).length === 1 ? 'unit' : 'units'}</>}
    keys={'Dashed rings are the right size. The tap changes one token, so only its own glass should move.'
      + (below ? ' A minus marks a glass below zero.' : '')}>
    <svg className="r4c-glass" viewBox={'0 0 120 ' + (tapped ? 106 : 82)} role="img" aria-label={label}>
      <rect className="r4c-furnace" x="2" y="12" width="116" height="10" rx="3" />
      <text className="r4c-furnace-name" x="60" y="19">{units.length === 1 ? 'the same unit' : 'the same ' + units.length + ' units'} for every token</text>
      {tokens.map((x, i) => {
        const tone = !checks ? 'tone-cool' : got && near(got[i], wanted[i]) ? 'tone-good' : 'tone-bad';
        const blown = checks ? got?.[i] : wanted[i];
        const size = radius(blown);
        return <g key={i} className={tone}>
          <text className="r4c-token" x={across(i)} y="8">x = {say(x)}</text>
          <path className="r4c-neck" d={'M' + across(i) + ' 22V' + (44 - (size || radius(wanted[i])))} />
          {checks && size > 0 && <circle className="r4c-bulb" cx={across(i)} cy="44" r={size} />}
          <circle className="r4c-ring" cx={across(i)} cy="44" r={radius(wanted[i])} />
          {typeof blown === 'number' && blown < 0 && <text className="r4c-sign" x={across(i)} y="46.6">−</text>}
          <text className="r4c-value" x={across(i)} y="66">{checks ? entry(got, i) : say(wanted[i])}</text>
          <text x={across(i)} y="74">{checks ? under(got?.[i], wanted[i]) : 'wanted'}</text>
        </g>;
      })}
      {!tokens.length && <text className="r4c-value" x="60" y="47">no tokens, so no glass</text>}
      {tapped && <>
        <path className="r4c-rule" d="M4 79H116" />
        <text className="r4c-token" x="60" y="88">tap token {tapped.at + 1}: {say(tokens[tapped.at])} → {say(tapped.tokens[tapped.at])}</text>
        {tokens.map((_, i) => {
          const state = tapped.moved[i];
          const fair = state === (i === tapped.at);
          return <g key={i} className={state === undefined ? 'tone-dim' : !fair ? 'tone-bad' : i === tapped.at ? 'tone-warm' : 'tone-good'}>
            <circle className="r4c-lamp" cx={across(i)} cy="95" r="2.4" />
            <text x={across(i)} y="104">{state === undefined ? 'none' : state ? 'moved' : 'still'}</text>
          </g>;
        })}
      </>}
    </svg>
  </Frame>;
}

export const glassblower: Replay = {
  score: 'lines of glass came out true.',
  samples: cases => cases.map(fixture => [tap(fixture).tokens, parts(fixture).units]),
  explain(index, cases, checks) {
    const problem = unusable(checks[index], Array.isArray, 'a list with one number per token');
    if (problem) return problem;
    const { tokens } = parts(cases[index]);
    const wanted = cases[index][1] as number[];
    const got = checks[index].value as unknown[];
    const named = names(tokens, wanted);
    if (checks[index].ok) return tokens.length
      ? named.tokens + ' left as ' + named.glasses + ', ' + (named.one ? '' : 'each ') + 'shaped by its own value alone.'
      : 'The line is empty, so no glass comes out.';
    if (got.length !== wanted.length) return 'One glass per token means ' + wanted.length + ' here. Yours sent ' + got.length + '.';
    const k = wanted.findIndex((value, i) => !near(got[i], value) && !hair(got[i], value));
    if (k < 0) return 'Your glasses match to three decimals but are not exact. Look for a tiny extra number, or a rounding, in your sum.';
    const carried = wanted.slice(0, k + 1).reduce((sum, value) => sum + value, 0);
    return 'Token ' + (k + 1) + ' is ' + say(tokens[k]) + ', and on its own it should become ' + say(wanted[k]) + '. Yours made ' + show(got[k])
      + (k && near(got[k], carried) ? ', which is its own glass plus every glass before it.' : '.');
  },
  View: Glassworks,
};
