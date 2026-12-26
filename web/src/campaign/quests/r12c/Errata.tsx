import { answer, show, tone, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { CaseCards } from '../../replay';
import { listed } from './Market';

type Entry = [number, number, number[]];
type Read = [number, string] | null;

/** One Library shelf in revision order, and the page a mission pinned at `pin` should read. */
function shelf([[records, pin, slack], wanted]: Fixture) {
  const pages = [...(records as Entry[])].sort((a, b) => a[0] - b[0]);
  return { pages, pin: pin as number, slack: slack as number, wanted: wanted as Read };
}
const hits = ([, claimed, reruns]: Entry, slack: number) => reruns.filter(got => Math.abs(got - claimed) <= slack).length;
const isRead = (value: unknown): value is [number, string] => Array.isArray(value) && value.length === 2
  && typeof value[0] === 'number' && typeof value[1] === 'string';
const clip = (text: string, limit: number) => text.length > limit ? text.slice(0, limit - 1) + '…' : text;
const written = (value: unknown) => value === null ? 'None'
  : isRead(value) ? 'rev ' + value[0] + ' ' + clip(value[1], 12) : clip(show(value), 18);
const sent = (check: WorkshopCheck) => check.error || check.value === undefined ? 'No answer' : written(check.value);

/** One of the two answers under the shelf, on two lines so a long word still fits. */
function Card({ x, colour, title, value }: { x: number; colour: string; title: string; value: string }) {
  const [first, ...rest] = value.startsWith('rev ') ? [value.split(' ').slice(0, 2).join(' '), value.split(' ').slice(2).join(' ')] : [value];
  const long = (text: string) => text.length > 11 ? 56 : undefined;
  return <g className={'r12c-card tone-' + colour}>
    <rect x={x} y="78" width="61" height="30" rx="3" />
    <text x={x + 30.5} y="86">{title}</text>
    <text className="r12c-value" x={x + 30.5} y="95" textLength={long(first)} lengthAdjust="spacingAndGlyphs">{first}</text>
    <text className="r12c-value" x={x + 30.5} y="104" textLength={long(rest.join(' '))} lengthAdjust="spacingAndGlyphs">{rest.join(' ')}</text>
  </g>;
}

function Shelf(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { pages, pin, slack, wanted } = shelf(cases[selected]);
  const check = checks?.[selected];
  const value = answer(check);
  const step = Math.min(40, 132 / pages.length);
  const width = step - 5;
  const start = (132 - step * pages.length) / 2;
  const line = Math.max(1, Math.min(131, start + step * pages.filter(page => page[0] <= pin).length));
  const label = 'Library pages in revision order. ' + pages.map(([revision, claimed, reruns]) => 'Revision ' + revision
    + ' claims ' + claimed + ', ' + (reruns.length ? 'reruns got ' + reruns.join(' and ') : 'never rerun') + '.').join(' ')
    + ' The mission is pinned at revision ' + pin + ', and a rerun matches within ' + slack + '.'
    + (!check ? '' : ' The mission needs ' + written(wanted) + '. Your spell: ' + sent(check) + '.');

  return <div className="replay">
    <figure>
      <svg className="r12c-errata" viewBox="0 0 132 110" role="img" aria-label={label}>
        <text className="r12c-pin-name" x={Math.max(42, Math.min(90, line))} y="7">pin rev {pin} · slack {slack}</text>
        {pages.map(page => {
          const [revision, claimed, reruns] = page;
          const i = pages.indexOf(page);
          const x = start + i * step + 2.5;
          const middle = x + width / 2;
          return <g key={revision} className={revision > pin ? 'r12c-later' : ''}>
            <text x={middle} y="16">rev {revision}</text>
            <rect className="r12c-page" x={x} y="20" width={width} height="54" rx="2" />
            <text x={middle} y="28">claims</text>
            <text className="r12c-words" x={middle} y="36">{claimed}</text>
            <path className="r12c-rule" d={'M' + (x + 3) + ' 40H' + (x + width - 3)} />
            {reruns.slice(0, 3).map((got, k) => <text key={k} x={middle} y={49 + k * 9}
              className={!check ? 'r12c-rerun' : Math.abs(got - claimed) <= slack ? 'r12c-rerun match' : 'r12c-rerun miss'}>
              got {got}</text>)}
            {!reruns.length && <text className="r12c-rerun" x={middle} y="54">no rerun</text>}
            {check && wanted && wanted[0] === revision && <rect className="r12c-due" x={x + 1.8} y="21.8" width={width - 3.6} height="50.4" rx="1" />}
            {isRead(value) && value[0] === revision && <rect className={'r12c-mine tone-' + tone(check)}
              x={x - 2} y="18" width={width + 4} height="58" rx="3" />}
          </g>;
        })}
        <path className="r12c-pin" d={'M' + line + ' 10V76'} />
        {check ? <>
          <Card x={3} colour="warm" title="mission needs" value={written(wanted)} />
          <Card x={68} colour={tone(check)} title="your spell read" value={sent(check)} />
        </> : <text className="r12c-head tone-plain" x="66" y="94">What should it read?</text>}
      </svg>
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Missions"
        detail={fixture => {
          const item = shelf(fixture);
          return <small>{item.pages.length > 1 ? 'revs ' : 'rev '}{item.pages.map(page => page[0]).join(' ')}
            <br />pin {item.pin} · slack {item.slack}</small>;
        }}
        verdict={(fixture, result) => !result ? 'Needs ' + written(shelf(fixture).wanted)
          : result.ok ? written(shelf(fixture).wanted) : 'Sent ' + sent(result)} />
      {props.select && <p className="replay-key">Each page: its claim above our reruns. After a cast, teal reruns match and coral ones miss. The gold inner line is the page the mission needs, the thick frame the page you read.</p>}
    </div>
  </div>;
}

export const errata: Replay = {
  score: 'missions read true.',
  explain(index, cases, checks) {
    const check = checks[index];
    // None is a real answer here: it means nothing on the shelf counts yet.
    if (check.value !== null) {
      const problem = unusable(check, isRead, '[revision, word], or None');
      if (problem) return problem;
    }
    const { pages, pin, slack, wanted } = shelf(cases[index]);
    const best = pages.find(page => wanted && page[0] === wanted[0]);
    const tallied = (page: Entry) => hits(page, slack) + ' of ' + page[2].length
      + (page[2].length === 1 ? ' rerun' : ' reruns') + ' within ' + slack + ' of ' + page[1];
    const truth = !best ? 'No page at or before revision ' + pin + ' has a matching rerun, so the answer is None.'
      : 'Revision ' + best[0] + ' has ' + tallied(best) + ', so the mission reads it as ' + wanted![1] + '.';
    const idle = pages.filter(page => page[0] <= pin && !hits(page, slack) && (!best || page[0] > best[0])).map(page => String(page[0]));
    const later = pages.filter(page => page[0] > pin).map(page => String(page[0]));
    const aside = idle.length ? ' No rerun matches revision ' + listed(idle) + ', so ' + (idle.length > 1 ? 'they are' : 'it is') + ' skipped.'
      : later.length ? ' Revision ' + listed(later) + ' came after the pin.' : '';
    if (check.ok) return truth + aside;
    if (check.value === null) return truth + aside + ' Your spell read None.';
    const [revision, word] = check.value as [number, string];
    const page = pages.find(item => item[0] === revision);
    if (!page) return truth + ' Yours named revision ' + revision + ', which is not on the shelf.';
    if (revision > pin) return truth + ' Yours read revision ' + revision + ', which came after the pin.';
    if (!hits(page, slack)) {
      return truth + ' Yours called revision ' + revision + ' ' + clip(word, 14) + ', but '
        + (page[2].length ? 'it has ' + tallied(page) + '.' : 'it was never rerun.');
    }
    if (best && revision === best[0]) return truth + ' Yours called it ' + clip(word, 14) + '.';
    return truth + ' Yours stopped at revision ' + revision + ', but a newer page also counts.';
  },
  View: Shelf,
};
