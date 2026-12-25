import { Frame, Tokens, answer, num, say, unusable } from '../../kit';
import type { Chip, Fixture, Replay, ReplayProps } from '../../kit';

const NAMES = ['Ada', 'Bo', 'Cal', 'Dot', 'Eli', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jun', 'Kit', 'Lu'];
const who = (home: number) => NAMES[home % NAMES.length];
const BASE = 58;
const TALL = 42;

function read([[risk, frost, blankets], wanted]: Fixture) {
  return { risk: risk as number[], frost: frost as number[], blankets: Number(blankets), wanted: wanted as number | null };
}
/** The homes at or above a bar, riskiest first. */
function warmed(risk: number[], bar: number) {
  return risk.map((_, home) => home).filter(home => risk[home] >= bar).sort((a, b) => risk[b] - risk[a]);
}
const frosted = (frost: number[], homes: number[]) => homes.filter(home => frost[home]);
const names = (homes: number[]) => homes.map(who).join(', ');
const chips = (homes: number[], tone: Chip['tone']): Chip[] => homes.map(home => ({ text: who(home), tone }));
const plural = (count: number, word: string) => count + ' ' + word + (count === 1 ? '' : 's');
const height = (value: number) => TALL * Math.max(0, Math.min(1.08, value));

function Village(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { risk, frost, blankets } = read(cases[selected]);
  const check = checks?.[selected];
  const bar = num(answer(check));
  const barred = !Number.isNaN(bar);
  const out = barred ? warmed(risk, bar) : [];
  const order = risk.map((_, home) => home).sort((a, b) => risk[b] - risk[a]);
  const column = 122 / order.length;
  const cold = order.filter(home => frost[home]);
  const missed = cold.filter(home => !out.includes(home));
  const alarms = out.filter(home => !frost[home]);
  // A spell that sends None hands out nothing, which is a real answer here.
  const none = !!check && !check.error && check.value === null;
  const answered = barred || none;
  const over = out.length > blankets;
  const line = barred ? BASE - height(bar) : BASE;
  const label = risk.length + ' homes and ' + plural(blankets, 'blanket') + '. By risk: '
    + order.map(home => who(home) + ' ' + say(risk[home]) + (frost[home] ? ', frost came' : ', no frost')).join('; ') + '. '
    + (barred ? 'Your bar is ' + say(bar) + ', so ' + (out.length ? 'blankets go to ' + names(out) : 'no blanket goes out')
      + (over ? ', more blankets than you have' : '') + '.'
      : none ? 'Your spell sent back None, so no blanket goes out.'
        : check ? 'Your spell sent back no bar.' : 'No blanket is out yet.');
  return <Frame {...props} label="Villages" keys="A snowflake marks a home where frost came. A striped roll is a blanket."
    detail={fixture => {
      const village = read(fixture);
      return <>{village.risk.length} homes<br />{plural(village.blankets, 'blanket')}<br />frost {village.frost.filter(Boolean).length}</>;
    }}>
    <svg className="r2b-village" viewBox="0 0 130 86" role="img" aria-label={label}>
      <rect className="r2b-night" x=".5" y=".5" width="129" height="85" rx="3" />
      <text className={'r2b-start ' + (over ? 'r2b-wrong' : 'r2b-gold')} x="4" y="8">
        {answered ? 'blankets out: ' + out.length + ' of ' + blankets : 'blankets: ' + blankets}
      </text>
      {order.map((home, i) => {
        const x = 4 + i * column;
        const wide = Math.min(11, column - 2);
        const left = x + (column - wide) / 2;
        const top = BASE - height(risk[home]);
        const covered = out.includes(home);
        const tone = !answered ? 'tone-cool' : covered ? (frost[home] ? 'tone-good' : 'tone-warm')
          : frost[home] ? 'tone-bad' : 'tone-dim';
        const mid = x + column / 2;
        return <g key={home}>
          <rect className={'r2b-risk ' + tone} x={left} y={top} width={wide} height={Math.max(.8, BASE - top)} />
          {covered && <g className="r2b-blanket">
            <rect x={left - .5} y={top - 5.5} width={wide + 1} height="4.5" rx="1.5" />
            <path d={'M' + (left + wide / 3) + ' ' + (top - 5.5) + 'v4.5M' + (left + wide * 2 / 3) + ' ' + (top - 5.5) + 'v4.5'} />
          </g>}
          <text x={mid} y={BASE + 7}>{who(home)}</text>
          <text className="r2b-small" x={mid} y={BASE + 14}>{say(risk[home]).replace(/^0\./, '.')}</text>
          {!!frost[home] && <path className="r2b-flake"
            d={'M' + mid + ' ' + (BASE + 17) + 'v7M' + (mid - 3) + ' ' + (BASE + 18.7) + 'l6 3.6M' + (mid + 3) + ' ' + (BASE + 18.7) + 'l-6 3.6'} />}
        </g>;
      })}
      <path className="r2b-ground" d={'M3 ' + BASE + 'H127'} />
      {barred && <g className={check?.ok ? 'r2b-bar right' : 'r2b-bar'}>
        <path d={'M3 ' + line + 'H127'} />
        {/* Under the line when it runs near the top, so the two never cross. */}
        <text className="r2b-end" x="126" y={line < 18 ? line + 6.5 : line - 1.5}>your bar {say(bar)}</text>
      </g>}
    </svg>
    <Tokens label={answered ? 'Homes where frost came with no blanket: ' + (names(missed) || 'none')
      + '. Homes with a blanket and no frost: ' + (names(alarms) || 'none') + '.'
      : 'Homes where frost came: ' + (names(cold) || 'none') + '.'}
      rows={answered ? [
        { name: 'frost, no blanket', items: chips(missed, 'bad'), empty: 'nobody' },
        { name: 'blanket, no frost', items: chips(alarms, 'warm'), empty: 'nobody' },
      ] : [{ name: 'frost came to', items: chips(cold, 'cool'), empty: 'nobody' }]} />
  </Frame>;
}

export const blankets: Replay = {
  score: 'villages are covered well.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { risk, frost, blankets: stock, wanted } = read(cases[index]);
    const top = Math.max(...risk);
    const total = frost.filter(Boolean).length;
    const story = (bar: number) => {
      const out = warmed(risk, bar);
      return 'Bar ' + say(bar) + ' sends out ' + plural(out.length, 'blanket') + ' of ' + stock + ' and reaches '
        + frosted(frost, out).length + ' of ' + plural(total, 'frosted home') + '.';
    };
    const noFit = 'No bar fits: even the top risk, ' + say(top) + ', covers ' + plural(warmed(risk, top).length, 'home')
      + ' and you have ' + plural(stock, 'blanket') + '.';
    if (check.value === null) {
      return wanted === null ? noFit + ' None is right.'
        : 'Your spell sent back None, but a bar does fit here. ' + story(wanted);
    }
    const problem = unusable(check, value => !Number.isNaN(num(value)), 'a risk score or None');
    if (problem) return problem;
    const got = num(check.value);
    if (check.ok && wanted !== null) return story(wanted) + ' Yours is that bar.';
    const out = warmed(risk, got);
    if (wanted === null) return noFit + ' Return None. Your bar ' + say(got) + ' sends out ' + out.length + '.';
    if (!risk.includes(got)) {
      // Written out in full when rounding would make it look like one of the scores.
      const shown = risk.some(score => say(score) === say(got)) ? String(got) : say(got);
      return 'Your bar ' + shown + ' is not one of the risk scores. ' + story(wanted);
    }
    if (out.length > stock) return 'Your bar ' + say(got) + ' sends out ' + out.length + ' blankets, but you only have ' + stock + '.';
    const missed = frosted(frost, warmed(risk, wanted)).filter(home => !out.includes(home));
    if (missed.length) {
      return 'Your bar ' + say(got) + ' leaves ' + names(missed) + ' out in the frost. ' + story(wanted);
    }
    return 'Your bar ' + say(got) + ' reaches no more frosted homes than ' + say(wanted) + ' does, yet sends out '
      + plural(out.length, 'blanket') + ' instead of ' + warmed(risk, wanted).length + '. Take the highest such bar.';
  },
  View: Village,
};
