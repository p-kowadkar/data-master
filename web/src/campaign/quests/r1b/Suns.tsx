import { Frame, Tokens, num, say, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, Tone } from '../../kit';
import { howMany, near, sentList, told } from './shared';

const read = ([[scores], wanted]: Fixture) => ({ scores: scores as number[], wanted: wanted as number[] });
/** A share the checker cannot tell from 0, such as e to the −2000. */
const dark = (share: number) => Math.abs(share) <= 1e-8;
/** A share as a percentage. */
function percent(share: number) {
  const value = share * 100;
  return dark(share) ? '0%' : value > 0 && value < .1 ? '<0.1%' : say(Math.round(value * 10) / 10) + '%';
}
/** Written longer when rounding would make a wrong share look right. */
const shown = (share: number, wanted: number) => percent(share) === percent(wanted) && !near(share, wanted)
  ? String(+(share * 100).toPrecision(10)) + '%' : percent(share);
const total = (shares: number[]) => shares.reduce((sum, share) => sum + share, 0);
/** Squeezes long text into its column, so neighbours never run together. */
const fit = (text: string, glyph: number, room: number) => text.length * glyph > room
  ? { textLength: room, lengthAdjust: 'spacingAndGlyphs' as const } : {};

function Suns(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { scores, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const sent = sentList(check);
  const got = scores.map((_, i) => num(sent?.[i]));
  const count = Math.min(6, scores.length);
  const column = 112 / count;
  const most = Math.min(column / 2 - 1.5, 24);
  // Area, not width, grows with the share, so two halves look as bright as one whole.
  const glow = (share: number) => Math.sqrt(12.25 + (most * most - 12.25) * Math.max(0, Math.min(1, share)));
  const given = total(got.filter(share => share > 0));
  const whole = !!sent && sent.length === scores.length && got.every(share => !Number.isNaN(share));
  const sum = whole ? total(got) : NaN;
  const summed = !check ? 'waiting to be lit'
    : sent && sent.length !== scores.length ? howMany(sent) + ' shares for ' + scores.length + (scores.length === 1 ? ' lamp' : ' lamps')
      : Number.isNaN(sum) ? 'the dial can’t read this' : 'lamps add up to ' + shown(sum, 1);
  let used = 0;
  const top = Math.max(...scores);
  const label = 'Lamps with scores ' + scores.map(say).join(', ') + '. Their shares of the light should be '
    + wanted.map(percent).join(', ') + '.'
    + (!check ? ' They are not lit yet.' : sent ? ' Yours get ' + (sent.length ? got.map((share, i) =>
      Number.isNaN(share) ? 'no share' : shown(share, wanted[i])).join(', ') : 'nothing') + ', and ' + summed + '.'
      : ' Your spell sent back no list.');
  return <Frame {...props} wide label="Lamp rows"
    detail={fixture => <>scores<br />{read(fixture).scores.map(say).join(', ')}</>}
    keys="A bigger glow is a bigger share. Dashed rings show the true shares.">
    <svg className="r1b-suns" viewBox="0 0 120 98" role="img" aria-label={label}>
      <rect className="r1b-night" x=".5" y=".5" width="119" height="97" rx="4" />
      {scores.slice(0, count).map((score, i) => {
        const x = 4 + column * (i + .5);
        const right = near(got[i], wanted[i]);
        const mine = !check ? '?' : Number.isNaN(got[i]) ? '?' : shown(got[i], wanted[i]);
        return <g key={i} className={'tone-' + (!check ? 'dim' : right ? 'good' : 'bad')}>
          {got[i] > 0 && !dark(got[i]) && <circle className="r1b-glow" cx={x} cy="29" r={glow(got[i])} />}
          <circle className="r1b-ring" cx={x} cy="29" r={glow(wanted[i])} />
          <circle className={'r1b-lamp' + (got[i] > 0 && !dark(got[i]) ? ' lit' : '')} cx={x} cy="29" r="3" />
          <text x={x} y="60" {...fit('score ' + say(score), 2.9, column - 2)}>score {say(score)}</text>
          <text className="r1b-share" x={x} y="69" {...fit(mine, 3.8, column - 2)}>{mine}</text>
        </g>;
      })}
      <rect className="r1b-cell" x="8" y="76" width="104" height="7" />
      {got.map((share, i) => {
        if (!(share > 0)) return null;
        const start = Math.min(1, used);
        used += share;
        const width = 104 * (Math.min(1, used) - start);
        return width > 0 && <rect key={i} className={'r1b-slice tone-' + (near(share, wanted[i]) ? 'good' : 'bad')}
          x={8 + 104 * start} y="76" width={width} height="7" />;
      })}
      <text className={!check ? '' : near(sum, 1) ? 'r1b-right' : 'r1b-wrong'} x="60" y="92">
        {summed}{given > 1 + 1e-6 ? ', too much' : ''}</text>
    </svg>
    {check?.ok && <Tokens label={'Shifted by the top score, the scores are ' + scores.map(score => say(score - top)).join(', ')
      + ', and their exps are ' + scores.map(score => say(Math.exp(score - top))).join(', ') + '.'}
      rows={[{
        name: 'shifted by the top score, then exp',
        items: scores.map(score => ({ text: say(score - top), sub: 'exp ' + say(Math.exp(score - top)), tone: 'warm' as Tone })),
      }]} />}
  </Frame>;
}

export const suns: Replay = {
  score: 'rows of lamps read true.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { scores, wanted } = read(cases[index]);
    const sent = sentList(check);
    if (!sent) return unusable(check, () => false, 'a list of shares, one for each lamp');
    if (sent.length !== scores.length) {
      return 'There ' + (scores.length === 1 ? 'is 1 lamp' : 'are ' + scores.length + ' lamps') + ' here, so send back '
        + scores.length + (scores.length === 1 ? ' share' : ' shares') + '. Yours sent ' + howMany(sent) + '.';
    }
    const truth = scores.length === 1 ? 'The only lamp should take all of the light, 100%.'
      : 'Scores ' + scores.map(say).join(', ') + ' should share the light as ' + wanted.map(percent).join(', ') + '.';
    if (check.ok) return truth + (scores.length === 1 ? ' Yours does.' : ' Yours do.');
    const got = sent.map(num);
    const odd = got.findIndex(Number.isNaN);
    if (odd >= 0) return truth + ' Yours gave lamp ' + (odd + 1) + ' ' + told(sent[odd], 12) + ', which is not a share.';
    const sum = total(got);
    if (!near(sum, 1)) return truth + ' Yours add up to ' + shown(sum, 1) + ', not 100%.';
    const slip = Math.max(0, got.findIndex((share, i) => !near(share, wanted[i])));
    const twin = got.findIndex((share, i) => near(share, got[slip]) && scores[i] !== scores[slip]);
    if (twin >= 0) {
      return truth + ' Yours gives scores ' + say(scores[slip]) + ' and ' + say(scores[twin]) + ' the same share, '
        + shown(got[slip], wanted[slip]) + '.';
    }
    return truth + ' Yours gives lamp ' + (slip + 1) + ' ' + shown(got[slip], wanted[slip]) + '.';
  },
  View: Suns,
};
