import { Frame, Matrix, Note, answer, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { count, fit, near, numbers, same, wrapped } from './shared';

/** Past this many torches there are too many draws to try them all. */
const MOST = 4;

function read([[activations, mask, rate, training], wanted]: Fixture) {
  return {
    activations: activations as number[], mask: mask as number[], rate: Number(rate),
    training: training === true, wanted: wanted as number[],
  };
}
const some = (values: number[]) => values.map(say).join(', ');
const row = (value: unknown, size: number) => numbers(value) && value.length === size ? value : undefined;
/** Every way that many torches can stay lit or go out. */
const draws = (size: number) => size > MOST ? []
  : Array.from({ length: 2 ** size }, (_, m) => Array.from({ length: size }, (__, i) => Math.floor(m / 2 ** i) % 2));
/** Each case sends every possible training draw through the spell, then one evaluation crossing. */
const tries = (fixture: Fixture) => {
  const { activations, mask, rate } = read(fixture);
  const all = draws(activations.length);
  return all.length ? [...all.map(drawn => [activations, drawn, rate, true]), [activations, mask, rate, false]] : [];
};

/** The player's training light averaged over every draw, weighted by its chance, and their evaluation light. */
function compare({ cases, painted }: Pick<ReplayProps, 'cases' | 'painted'>, selected: number) {
  if (!painted) return undefined;
  const { activations, rate } = read(cases[selected]);
  const size = activations.length;
  const all = draws(size);
  if (!all.length) return undefined;
  const from = cases.slice(0, selected).reduce((total, fixture) => total + tries(fixture).length, 0);
  const lights = all.map((_, i) => row(painted[from + i]?.value, size));
  const evaluation = row(painted[from + all.length]?.value, size);
  if (!evaluation || !lights.every(Boolean)) return undefined;
  const average = activations.map((_, torch) => all.reduce((total, drawn, i) =>
    total + lights[i]![torch] * drawn.reduce((chance, lit) => chance * (lit ? 1 - rate : rate), 1), 0));
  return { average, evaluation };
}

function flame(height: number) {
  const half = Math.min(7, 2.5 + height * .16);
  return 'M0 0C' + -half + ' ' + -height * .15 + ' ' + -half * .7 + ' ' + -height * .65 + ' 0 ' + -height
    + 'C' + half * .7 + ' ' + -height * .65 + ' ' + half + ' ' + -height * .15 + ' 0 0Z';
}

function Bridge(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { activations, mask, rate, training, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const got = row(answer(check), activations.length);
  const seen = compare(props, selected);
  const top = Math.max(1e-9, ...activations.map(Math.abs), ...wanted.map(Math.abs));
  const height = (x: number) => x === 0 ? 0 : Math.max(2, Math.min(38, Math.abs(x) / top * 32));
  const at = (i: number) => 4 + (i + .5) * 122 / activations.length;
  const label = (training ? 'A training crossing' : 'An evaluation crossing') + ' with drop rate ' + say(rate) + '. '
    + activations.map((x, i) => 'Torch ' + (i + 1) + ' has strength ' + say(x) + ' and mask ' + mask[i] + '.'
      + (!check ? '' : ' It should burn at ' + say(wanted[i]) + '.'
        + (got ? ' Yours burns at ' + say(got[i]) + '.' : ' Yours does not light it.'))).join(' ');
  return <Frame {...props} label="Crossings"
    keys="Under each torch: its mask, the strength coming in and the strength you send out. Dashed outlines show how high each flame should burn. A blue flame is negative."
    detail={fixture => <>{read(fixture).training ? 'training' : 'evaluation'}<br />in {some(read(fixture).activations)}<br />mask {some(read(fixture).mask)}<br />drop {say(read(fixture).rate)}</>}>
    <svg className="r3b-torches" viewBox="0 0 130 106" role="img" aria-label={label}>
      <rect className={'r3b-mode' + (training ? ' training' : '')} x="19" y="1" width="92" height="10" rx="5" />
      <text className="r3b-mode-name" x="65" y="8">{training ? 'TRAINING' : 'EVALUATION'} · drop {say(rate)}</text>
      <path className="r3b-plank" d="M2 66H128v5H2z" />
      <path className="r3b-arch" d="M8 80q14-12 28 0M51 80q14-12 28 0M94 80q14-12 28 0" />
      {activations.map((x, i) => <g key={i}>
        <path className="r3b-post" d={'M' + (at(i) - 1.5) + ' 54h3v12h-3zM' + (at(i) - 4) + ' 51h8l-2 4h-4z'} />
        {got && got[i] !== 0 && <path className={'r3b-flame' + (got[i] < 0 ? ' cold' : '')} d={flame(height(got[i]))}
          transform={'translate(' + at(i) + ' 51)'} />}
        {check && wanted[i] !== 0 && <path className="r3b-ghost" d={flame(height(wanted[i]))}
          transform={'translate(' + at(i) + ' 51)'} />}
        <text className="r3b-faint" x={at(i)} y="86">mask {mask[i]}</text>
        <text x={at(i)} y="94">in {fit(x)}</text>
        {check && <text className={'r3b-value' + (!got ? '' : near(got[i], wanted[i]) ? ' right' : ' missed')} x={at(i)} y="103">
          out {got ? fit(got[i]) : '?'}</text>}
      </g>)}
    </svg>
    {seen && <Matrix corner="torch" cols={activations.map((_, i) => i + 1)} rows={['training, averaged', 'evaluation']}
      cells={[seen.average, seen.evaluation].map(line => line.map((x, i) =>
        ({ text: fit(x), tone: near(x, activations[i]) ? 'good' as const : 'bad' as const, shade: .5 })))}
      label={'Your training light averaged over every possible mask is ' + some(seen.average)
        + '. Your evaluation light is ' + some(seen.evaluation) + '. Both should be ' + some(activations) + '.'} />}
    {seen && <Note>Averaged over every way the torches can go out, both rows should read {some(activations)}.</Note>}
  </Frame>;
}

export const torches: Replay = {
  score: 'crossings are lit right.',
  samples: cases => cases.flatMap(tries),
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = wrapped(check) || unusable(check, numbers, 'a list of strengths, one for each torch');
    if (problem) return problem;
    const { activations, mask, rate, training, wanted } = read(cases[index]);
    const keep = 1 - rate;
    const truth = training
      ? 'In training, masked torches go out and lit ones are divided by ' + say(keep) + ', giving ' + show(wanted, 40) + '.'
      : 'At evaluation every torch burns at its own strength, ' + show(wanted, 40) + '.';
    if (check.ok) return truth + ' Yours do just that.';
    const got = check.value as number[];
    if (got.length !== activations.length) {
      return truth + ' Yours sends ' + count(got.length, 'strength') + ' for '
        + (activations.length === 1 ? '1 torch.' : activations.length + ' torches.');
    }
    if (same(got, wanted)) return truth + ' Return them as a list, in torch order.';
    const times = (factors: number[], by: number) => activations.map((x, i) => x * factors[i] * by);
    const all = activations.map(() => 1);
    const gave = (factors: number[], by: number) => same(got, times(factors, by));
    const why = !training
      ? gave(all, keep) ? ', scaled down again although training already made up the difference.'
        : gave(mask, 1) || gave(mask, 1 / keep) ? ', with torches still going out.'
          : gave(all, 1 / keep) ? ', scaled up as if this were training.' : '.'
      : gave(mask, 1) ? ', with the lit torches never divided by ' + say(keep) + '.'
        : gave(all, 1) ? ', as if nothing had gone out.'
          : gave(all, 1 / keep) ? ', with the masked torches still burning.'
            : gave(mask, 1 / rate) ? ', divided by the drop rate instead of ' + say(keep) + '.' : '.';
    return truth + ' Yours gives ' + show(got, 40) + why;
  },
  View: Bridge,
};
