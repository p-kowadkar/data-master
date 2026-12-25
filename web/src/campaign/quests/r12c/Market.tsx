import { Frame, show, tone, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

type Report = [string, string, string];

/** The claims of one market day, each with its witnesses and the agents repeating them. */
function market([[reports]]: Fixture) {
  const all = reports as Report[];
  return [...new Set(all.map(report => report[2]))].map(claim => {
    const told = all.filter(report => report[2] === claim);
    return {
      claim,
      reports: told.length,
      eyes: [...new Set(told.map(report => report[1]))]
        .map(eye => ({ eye, agents: told.filter(report => report[1] === eye).map(report => report[0]) })),
    };
  });
}

/** A string the spell returned. A float such as nan also arrives as text, but without Python's quotes. */
export const word = (check?: WorkshopCheck) =>
  typeof check?.value === 'string' && /^['"]/.test(check.actual ?? '') ? check.value : undefined;
export const clip = (text: string, limit: number) => text.length > limit ? text.slice(0, limit - 1) + '…' : text;

const witnesses = (count: number) => count + (count === 1 ? ' witness' : ' witnesses');
const counted = (count: number) => count + (count === 1 ? ' report' : ' reports');
const quoted = (claim: string) => '“' + claim + '”';
export const listed = (words: string[]) => words.length < 2 ? words.join('')
  : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];

function Stalls(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const claims = market(cases[selected]);
  const check = checks?.[selected];
  const said = word(check);
  const answered = !check ? '' : said !== undefined ? '“' + clip(said, 18) + '”'
    : check.value === undefined ? 'no answer' : clip(check.actual ?? show(check.value), 18);
  const width = 132 / claims.length;
  const tallest = Math.max(...claims.flatMap(stall => stall.eyes.map(eye => eye.agents.length)));
  const base = 33 + tallest * 7.6;
  const height = base + 31;
  const label = 'The market. ' + claims.map(stall => stall.claim + ': ' + counted(stall.reports) + ' from '
    + witnesses(stall.eyes.length) + ' (' + stall.eyes.map(eye => eye.eye).join(', ') + ').').join(' ')
    + (!check ? '' : check.value === undefined ? ' Your spell gave no answer.' : ' Your spell answered ' + answered + '.');
  return <Frame {...props} label="Market days"
    detail={([args]) => <>{market([args, null]).map(stall => stall.claim + ' ×' + stall.reports).join(', ')}</>}
    keys="Each dot is one report, stacked over the witness it came from. A solid dot is a witness speaking for themselves.">
    <svg className="r12c-market" viewBox={'0 0 132 ' + height} role="img" aria-label={label}>
      <text className={'r12c-head tone-' + (check ? tone(check) : 'plain')} x="66" y="7">
        {check ? 'Your spell: ' + answered : 'Who really saw it?'}
      </text>
      {claims.map((stall, i) => {
        const middle = (i + .5) * width;
        const gap = Math.min(13, (width - 8) / stall.eyes.length);
        const picked = said === stall.claim;
        return <g key={stall.claim}>
          <rect className={'r12c-stall' + (picked ? ' picked tone-' + tone(check) : '')}
            x={i * width + 1.5} y="11" width={width - 3} height={height - 12.5} rx="3" />
          <text className="r12c-claim" x={middle} y="20">{stall.claim}</text>
          {stall.eyes.map((source, j) => {
            const x = middle + (j - (stall.eyes.length - 1) / 2) * gap;
            const place = (k: number) => base - 9 - k * 7.6;
            return <g key={source.eye}>
              <path className="r12c-thread" d={'M' + x + ' ' + base + 'V' + place(source.agents.length - 1)} />
              {source.agents.map((agent, k) => <circle key={k} className={agent === source.eye ? 'r12c-own' : 'r12c-echo'}
                cx={x} cy={place(k)} r="3" />)}
              <path className="r12c-eye" d={'M' + x + ' ' + (base - 4) + 'l4 4-4 4-4-4z'} />
              <text x={x} y={base + 10.5}>{source.eye}</text>
            </g>;
          })}
          <text x={middle} y={base + 19}>{counted(stall.reports)}</text>
          <text className="r12c-count" x={middle} y={base + 26.5}>{witnesses(stall.eyes.length)}</text>
        </g>;
      })}
    </svg>
  </Frame>;
}

export const echoes: Replay = {
  score: 'market days are read right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, () => word(check) !== undefined, 'a claim or "unsure", as a string');
    if (problem) return problem;
    const claims = market(cases[index]);
    const wanted = String(cases[index][1]);
    const most = Math.max(...claims.map(stall => stall.eyes.length));
    const best = claims.find(stall => stall.claim === wanted);
    const louder = best && claims.find(stall => stall.claim !== wanted && stall.reports > best.reports);
    const truth = !best
      ? listed(claims.filter(stall => stall.eyes.length === most).map(stall => quoted(stall.claim))) + ' each have '
        + witnesses(most) + ', so the answer is “unsure”, however many reports each one has.'
      : claims.length === 1 ? 'Only ' + quoted(wanted) + ' is claimed, so it wins, even though its ' + counted(best.reports)
        + ' trace to ' + witnesses(most) + '.'
        : quoted(wanted) + ' has the most witnesses, ' + most + (louder ? ', while ' + quoted(louder.claim) + ' has ' + counted(louder.reports)
          + ' from only ' + louder.eyes.length + '.' : ', so it wins.');
    if (check.ok) return truth + ' Your spell agrees.';
    const said = word(check)!;
    if (said === 'unsure') return truth + ' Yours said “unsure”, but no other claim matches that many witnesses.';
    const chosen = claims.find(stall => stall.claim === said);
    if (!chosen) return truth + ' Yours said ' + quoted(clip(said, 20)) + ', which nobody reported.';
    return truth + ' Yours chose ' + quoted(said) + (!best && chosen.eyes.length === most ? ', but that is a tie.'
      : ', which has ' + witnesses(chosen.eyes.length) + ' behind ' + counted(chosen.reports) + '.');
  },
  View: Stalls,
};
