import { Frame, Note, num, say } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { problem, short } from './problem';

type Rates = [number, number, number];
const rates = (fixture: Fixture) => fixture[0] as Rates;
const BOATS = 10000;
const tally = (value: number) => (+value.toFixed(1)).toLocaleString('en-US');

/** The same three rates, counted out over ten thousand boats. */
function fleet([base, hit, falseRing]: Rates) {
  const sick = BOATS * base;
  const safe = BOATS - sick;
  const real = sick * hit;
  const wrong = safe * falseRing;
  return { sick, safe, real, wrong, rings: real + wrong };
}

const counted = (boats: ReturnType<typeof fleet>) => 'Of 10,000 boats, ' + tally(boats.sick) + ' are in distress and '
  + tally(boats.real) + ' of those ring the siren. ' + tally(boats.safe) + ' are safe and ' + tally(boats.wrong) + ' of those ring it.';

/** All the boats as one square, then only the ones that rang, poured into a bar. */
function Siren(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const [base, hit, falseRing] = rates(cases[selected]);
  const boats = fleet([base, hit, falseRing]);
  const wanted = cases[selected][1] as number | null;
  const check = checks?.[selected];
  const got = num(check?.value);
  const side = check?.ok ? 'right' : 'missed';
  // A column that holds any boats stays wide enough to see, with a gap between the two.
  const gap = base > 0 && base < 1 ? 1.4 : 0;
  const left = base <= 0 ? 0 : base >= 1 ? 114 : Math.max(2.5, Math.min(110, base * 114));
  const column = (x: number, width: number, share: number, sick: boolean) => width > 0 && <>
    <rect className={sick ? 'r1a-silent sick' : 'r1a-silent'} x={x} y="11" width={width} height={56 * (1 - share)} />
    <rect className={sick ? 'r1a-real' : 'r1a-false'} x={x} y={11 + 56 * (1 - share)} width={width} height={56 * share} />
  </>;
  const spot = 8 + 114 * Math.max(0, Math.min(1, got));
  const claim = !check ? '' : check.value === null && check.actual === 'None' ? 'yours: None'
    : Number.isNaN(got) ? 'yours: no number' : 'yours: ' + short(got) + (got < 0 || got > 1 ? ', off the bar' : '');
  const label = counted(boats) + ' ' + (wanted === null ? 'No boat rings, so there is no share to give.'
    : 'Among the boats that rang, the share in distress is ' + say(wanted) + '.')
    + (!check ? '' : check.value === null && check.actual === 'None' ? ' Your spell says None.'
      : Number.isNaN(got) ? ' Your spell gave no number.' : ' Your spell says ' + say(got) + '.');

  return <Frame {...props} label="Waters"
    detail={([args]) => <>base {say(Number(args[0]))}<br />hit {say(Number(args[1]))}<br />false {say(Number(args[2]))}</>}
    keys="Gold boats ring and are in distress. Coral boats ring and are safe. Dim boats stay quiet.">
    <svg className="r1a-siren" viewBox="0 0 130 116" role="img" aria-label={label}>
      <text x="65" y="7" textAnchor="middle">10,000 boats</text>
      {column(8, left, hit, true)}
      {column(8 + left + gap, 114 - left - gap, falseRing, false)}
      <rect className="r1a-frame" x="8" y="11" width="114" height="56" />
      <text x="8" y="75">{tally(boats.sick)} in distress</text>
      <text x="122" y="75" textAnchor="end">{tally(boats.safe)} safe</text>
      <text x="65" y="85" textAnchor="middle">only the boats that rang</text>
      {boats.rings > 0 ? <>
        <rect className="r1a-real" x="8" y="88" width={114 * boats.real / boats.rings} height="11" />
        <rect className="r1a-false" x={8 + 114 * boats.real / boats.rings} y="88" width={114 * boats.wrong / boats.rings} height="11" />
        <rect className="r1a-frame" x="8" y="88" width="114" height="11" />
      </> : <>
        <rect className="r1a-none" x="8" y="88" width="114" height="11" />
        <text x="65" y="96" textAnchor="middle">no boat rang</text>
      </>}
      {!Number.isNaN(got) && boats.rings > 0 && <path className={'r1a-flag ' + side} d={'M' + spot + ' 100l4 7h-8z'} />}
      <text className={'r1a-value ' + (check ? side : '')} x="65" y="114" textAnchor="middle">{claim}</text>
    </svg>
    <Note>Rings from boats in distress: {tally(boats.real)}. Rings from safe boats: {tally(boats.wrong)}.</Note>
  </Frame>;
}

export const siren: Replay = {
  score: 'rings read right.',
  explain(index, cases, checks) {
    const [base, hit, falseRing] = rates(cases[index]);
    const boats = fleet([base, hit, falseRing]);
    const wanted = cases[index][1] as number | null;
    const check = checks[index];
    const none = check.value === null && check.actual === 'None';
    if (wanted === null) {
      const truth = 'No boat can set this siren off here, so there is no share to give and the answer is None.';
      return check.ok ? truth + ' Your spell says so too.' : truth + ' Your spell sent back ' + (check.actual ?? 'nothing').replace(/^A value/, 'a value') + '.';
    }
    const truth = 'Of 10,000 boats, ' + tally(boats.real) + ' rings come from boats in distress and ' + tally(boats.wrong)
      + ' from safe ones, so the share that is real is ' + say(wanted) + '.';
    if (none) return truth + ' Your spell sent back None, but this siren does ring here.';
    const wrongKind = problem(check, value => !Number.isNaN(num(value)), 'a share from 0 to 1, or None');
    if (wrongKind) return wrongKind;
    if (check.ok) return truth + ' Your spell says the same.';
    const got = num(check.value);
    if (say(got) === say(wanted)) return truth + ' Yours differs past the third decimal.';
    const close = (value: number) => Math.abs(got - value) < 1e-7;
    return truth + ' Your spell says ' + say(got) + '.'
      + (close(hit / (hit + falseRing)) ? ' That would be right if half of all boats were in distress.'
        : close(hit) ? ' That is the chance a boat in distress sets it off, which is the question turned around.' : '');
  },
  showcase: 2,
  View: Siren,
};
