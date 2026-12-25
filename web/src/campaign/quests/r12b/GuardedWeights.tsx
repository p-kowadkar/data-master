import { Frame, Note, answer, num, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';

function read([[grads, old, target, lam], wanted]: Fixture) {
  const pushes = grads as number[][];
  const anchors = old as number[];
  const importance = anchors.map((_, i) => pushes.reduce((sum, g) => sum + g[i] ** 2, 0) / pushes.length);
  return { pushes, old: anchors, target: target as number[], lam: lam as number, importance, moved: wanted as number[] };
}

const close = (a: number, b: number) => Math.abs(a - b) <= 1e-7 * Math.max(Math.abs(a), Math.abs(b)) + 1e-8;
const all = (values: number[]) => values.map(value => say(value)).join(', ');

function Ropes(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { pushes, old, target, lam, importance, moved } = read(cases[selected]);
  const check = checks?.[selected];
  const value = answer(check);
  const sent = Array.isArray(value) ? value : undefined;
  const strongest = Math.max(1, ...pushes.flat().map(Math.abs));
  const strayed = !!check && moved.some((want, i) => !close(num(sent?.[i]), want));

  const label = 'Each weight, the pushes of the old drill examples on it, and where it moves. lam is ' + say(lam) + '. '
    + old.map((was, i) => 'Weight ' + i + ': old value ' + say(was) + ', the new law wants ' + say(target[i]) + ', old gradients '
      + all(pushes.map(g => g[i])) + (check ? ', importance ' + say(importance[i]) + ', your spell put it at '
      + (sent && i < sent.length ? show(sent[i], 14) : 'no value') + ', the right place is ' + say(moved[i]) : '') + '.').join(' ')
    + (sent && sent.length > old.length ? ' Your spell sent ' + sent.length + ' values for ' + old.length + ' weights.' : '');

  return <Frame {...props} label="Guard posts"
    keys="Arrows: each old example’s gradient. Ring: old value. Flag: the new law’s target. Solid dot: your spell."
    detail={([args]) => {
      const [grads, was, want, guard] = args as [number[][], number[], number[], number];
      return <>grads {grads.map(g => '[' + all(g) + ']').join(' ')}<br />old [{all(was)}] target [{all(want)}]<br />lam {say(guard)}</>;
    }}>
    <svg className="guard-chart" viewBox={'0 0 132 ' + (old.length * 46 + 2)} role="img" aria-label={label}>
      {old.map((was, i) => {
        const top = 2 + i * 46;
        const rail = top + 30;
        const low = Math.min(was, target[i]);
        const span = Math.abs(target[i] - was) || 1;
        const place = (at: number) => Math.max(52, Math.min(128, 62 + 56 * (at - low) / span));
        const got = sent && i < sent.length ? num(sent[i]) : NaN;
        const ok = close(got, moved[i]);
        return <g key={i}>
          {i > 0 && <path className="guard-split" d={'M2 ' + (top - 1) + 'H130'} />}
          <text className="guard-name" x="2" y={top + 6}>weight {i}</text>
          {check && <text className="guard-weight" x="130" y={top + 6} textAnchor="end">importance {say(importance[i])}</text>}
          <path className="guard-zero" d={'M22 ' + (top + 9) + 'v' + (pushes.length * 7)} />
          {pushes.slice(0, 4).map((g, k) => {
            const y = top + 12.5 + k * 7;
            const reach = g[i] / strongest * 11;
            const way = Math.sign(reach);
            return <g key={k} className="guard-push">
              {reach ? <>
                <path className="guard-shaft" d={'M22 ' + y + 'H' + (22 + reach)} />
                <path d={'M' + (22 + reach + way * 2) + ' ' + y + 'l' + (-way * 3) + ' -2v4z'} />
              </> : <circle cx="22" cy={y} r="1.3" />}
              <text x={way < 0 ? 24 : 20} y={y + 1.8} textAnchor={way < 0 ? 'start' : 'end'}>{say(g[i])}</text>
            </g>;
          })}
          <path className="guard-rail" d={'M' + place(was) + ' ' + rail + 'H' + place(target[i])} />
          <circle className="guard-old" cx={place(was)} cy={rail} r="3.6" />
          <path className="guard-flag" d={'M' + place(target[i]) + ' ' + rail + 'v-10l7 3-7 3'} />
          <text x={place(was)} y={rail + 11} textAnchor="middle">old {say(was)}</text>
          <text x={place(target[i])} y={rail + 11} textAnchor="middle">new {say(target[i])}</text>
          {check && !ok && <circle className="guard-ghost" cx={place(moved[i])} cy={rail} r="3.6" />}
          {Number.isFinite(got) && <g className={'guard-knob tone-' + (ok ? 'good' : 'bad')}>
            <circle cx={place(got)} cy={rail} r="2.6" />
            {/* Near the right edge the label ends there, so a long number is not cut off. */}
            <text x={place(got) > 100 ? Math.min(130, place(got) + 7) : Math.max(62, place(got))} y={rail - 13}
              textAnchor={place(got) > 100 ? 'end' : 'middle'}>you {show(got, 8)}</text>
          </g>}
        </g>;
      })}
    </svg>
    <Note>lam is {say(lam)}.{strayed && ' A dashed ring marks where a weight should have stopped.'}</Note>
  </Frame>;
}

export const ropes: Replay = {
  score: 'guard posts hold.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => Array.isArray(value), 'a list of new weights');
    if (problem) return problem;
    const { pushes, old, target, lam, importance, moved } = read(cases[index]);
    const value = check.value as unknown[];
    if (check.ok) {
      const top = importance.indexOf(Math.max(...importance));
      return lam === 0 ? 'With lam at 0 nothing is guarded, so every weight goes straight to the new target.'
        : 'Weight ' + top + ' matters most to the old drill (importance ' + say(importance[top]) + '), so it moves from '
          + say(old[top]) + ' only to ' + say(moved[top]) + ', short of ' + say(target[top]) + '.';
    }
    if (value.length !== old.length) {
      return (old.length === 1 ? 'There is 1 weight here, so send 1 value.' : 'There are ' + old.length + ' weights here, so send '
        + old.length + ' values.') + ' Your spell sent ' + value.length + '.';
    }
    const i = moved.findIndex((want, at) => !close(num(value[at]), want));
    if (i < 0) return 'Your spell sent ' + show(value, 40) + '.';
    return 'Old gradients on weight ' + i + ': ' + all(pushes.map(g => g[i])) + '. Squared, then averaged: ' + say(importance[i])
      + '. So its gap of ' + say(target[i] - old[i]) + ' is divided by 1 + ' + say(lam) + ' × ' + say(importance[i]) + ', taking it from '
      + say(old[i]) + ' to ' + say(moved[i]) + '. Your spell put it at ' + show(value[i], 14) + '.';
  },
  View: Ropes,
};
