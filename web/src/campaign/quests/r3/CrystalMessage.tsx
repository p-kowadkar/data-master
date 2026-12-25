import type { Fixture } from '../../../workshop/exercises';
import { CaseCards, numberVerdict, numeric, say, strange } from '../../replay';
import type { Replay, ReplayProps } from '../../replay';

const TURN = 0.1;
const signed = (value: number) => (value > 0 ? '+' : '') + say(value);

/** What really happens to y when Nia turns the first crystal. */
function shine([inputs]: Fixture) {
  const [x, w1, w2] = inputs.map(Number);
  const light = (first: number) => w2 * first * x;
  return { x, w1, w2, y: light(w1), moved: light(w1 + TURN) - light(w1) };
}

function CrystalMessage(props: ReplayProps) {
  const { cases, checks, selected, select } = props;
  const { x, w1, w2, y, moved } = shine(cases[selected]);
  const message = numeric(checks?.[selected]);
  const sent = !Number.isNaN(message);
  const tone = checks?.[selected].ok ? ' right' : ' missed';
  const reach = Math.max(Math.abs(moved), sent ? Math.abs(message * TURN) : 0) || 1;
  const bar = (value: number) => 'M60 0h' + 54 * value / reach;
  return <div className="replay">
    <figure>
      <svg className="crystals" viewBox="0 0 120 96" role="img" aria-label={'Light ' + say(x) + ' passes crystals w1 at ' + say(w1)
        + ' and w2 at ' + say(w2) + ', and y is ' + say(y) + '. Turning w1 up by ' + TURN + ' moves y by ' + signed(moved) + '.'
        + (sent ? ' Your message promised ' + signed(message * TURN) + '.' : '')}>
        <path className="crystal-beam" d="M12 19h98" />
        {([['x', x], ['w1', w1], ['w2', w2], ['y', y]] as const).map(([name, value], i) =>
          <g key={name} transform={'translate(' + [12, 45, 78, 108][i] + ' 19)'}>
            {i === 0 || i === 3 ? <circle className="crystal-lamp" r="5" /> : <path className="crystal" d="M0-8 6 0 0 8-6 0z" />}
            <text y="-11">{name}</text><text className="crystal-value" y="17">{say(value)}</text>
          </g>)}
        <path className={'crystal-message' + (sent ? tone : '')} d="M108 42H45m3.5-3L45 42l3.5 3" />
        <text className={'crystal-note' + (sent ? tone : '')} x="77" y="52">{!sent ? 'no message yet' : select ? 'your message: ' + say(message) : 'w2 × x = ' + say(message)}</text>
        <text className="crystal-label" x="4" y="66">Turn w1 by +{TURN} and y moves {signed(moved)}</text>
        <path className="crystal-bar" transform="translate(0 71)" d={bar(moved)} />
        {sent && <>
          <text className="crystal-label" x="4" y="83">Your message promised {signed(message * TURN)}</text>
          <path className={'crystal-bar' + tone} transform="translate(0 88)" d={bar(message * TURN)} />
        </>}
        <path className="replay-axis" d={'M60 68v6' + (sent ? 'm0 11v6' : '')} />
      </svg>
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Crystal settings" verdict={numberVerdict}
        detail={([inputs]) => <small>x {say(Number(inputs[0]))}<br />w1 {say(Number(inputs[1]))} · w2 {say(Number(inputs[2]))}</small>} />
    </div>
  </div>;
}

export const message: Replay = {
  score: 'messages came true.',
  explain(index, cases, checks) {
    const { y, moved } = shine(cases[index]);
    const answer = numeric(checks[index]);
    if (Number.isNaN(answer)) return strange(checks[index]);
    const truth = 'Turn w1 up by ' + TURN + ' and y moves by ' + signed(moved) + '. Your message of ' + say(answer) + ' promised ';
    if (checks[index].ok) return truth + 'exactly that.';
    return truth + signed(answer * TURN) + '.' + (Math.abs(answer - y) < 1e-9 ? ' It describes y itself, not how fast y changes.' : '');
  },
  View: CrystalMessage,
};
