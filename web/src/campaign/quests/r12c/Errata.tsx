import { Frame, show, tone, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps } from '../../kit';
import { clip, listed, word } from './Market';

type Entry = [number, boolean, string | null];

/** One Library shelf in revision order, and the page a mission pinned at `pin` should read. */
function shelf([[records, pin]]: Fixture) {
  const pages = [...(records as Entry[])].sort((a, b) => a[0] - b[0]);
  const at = pin as number;
  const best = pages.filter(page => page[1] && page[0] <= at).pop();
  return { pages, pin: at, best };
}
const words = (claim: string | null) => claim === null ? 'retracted' : claim;

/** One of the two answers under the shelf. A long one is squeezed to stay inside its card. */
function Card({ x, colour, title, value }: { x: number; colour: string; title: string; value: string }) {
  return <g className={'r12c-card tone-' + colour}>
    <rect x={x} y="63" width="61" height="23" rx="3" />
    <text x={x + 30.5} y="71">{title}</text>
    <text className="r12c-value" x={x + 30.5} y="82" textLength={value.length > 11 ? 54 : undefined}
      lengthAdjust="spacingAndGlyphs">{value}</text>
  </g>;
}

function Shelf(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { pages, pin, best } = shelf(cases[selected]);
  const check = checks?.[selected];
  const said = word(check);
  const wanted = cases[selected][1] as string | null;
  const needs = wanted === null ? 'None' : '“' + wanted + '”';
  const answered = !check ? '' : said !== undefined ? '“' + clip(said, 14) + '”'
    : check.value === undefined ? 'no answer' : clip(check.actual ?? show(check.value), 14);
  const step = Math.min(34, 132 / pages.length);
  const width = step - 5;
  const start = (132 - step * pages.length) / 2;
  const line = Math.max(1, Math.min(131, start + step * pages.filter(page => page[0] <= pin).length));
  const label = 'Library pages in revision order. ' + pages.map(page => 'Revision ' + page[0] + ', '
    + (page[1] ? 'reproduced' : 'unreproduced') + ': ' + words(page[2]) + '.').join(' ')
    + ' The mission is pinned at revision ' + pin + '.'
    + (!check ? '' : ' The mission needs ' + needs + (check.value === undefined ? '. Your spell gave no answer.' : '. Your spell read ' + answered + '.'));
  return <Frame {...props} label="Missions"
    detail={([args]) => {
      const shown = shelf([args, null]).pages;
      return <>{shown.length > 1 ? 'revs ' : 'rev '}{shown.map(page => page[0] + (page[1] ? '' : '?')).join(' ')}
        <br />pin {String(args[1])}</>;
    }}
    keys="A teal seal marks a reproduced page, and a ? on a card marks an unreproduced one. After a cast, the gold inner line is the page the mission needs. A thick outer frame holds the words your spell read.">
    <svg className="r12c-errata" viewBox="0 0 132 88" role="img" aria-label={label}>
      <text className="r12c-pin-name" x={Math.max(39, Math.min(93, line))} y="7">mission pinned at rev {pin}</text>
      {pages.map((page, i) => {
        const [revision, proven, claim] = page;
        const x = start + i * step + 2.5;
        const middle = x + width / 2;
        return <g key={revision} className={revision > pin ? 'r12c-later' : ''}>
          <text x={middle} y="16">rev {revision}</text>
          <rect className={'r12c-page' + (proven ? '' : ' unproven')} x={x} y="20" width={width} height="30" rx="2" />
          {proven && <>
            <circle className="r12c-seal" cx={x + width - 4} cy="24" r="3" />
            <path className="r12c-tick" d={'M' + (x + width - 5.6) + ' 24l1.2 1.3 2.1-2.6'} />
          </>}
          {/* A long word is squeezed to stay inside its page. */}
          <text className="r12c-words" x={middle} y="39" textLength={words(claim).length > 7 ? width - 5 : undefined}
            lengthAdjust="spacingAndGlyphs">{words(claim)}</text>
          <text x={middle} y="59">{proven ? 'proven' : 'unproven'}</text>
          {check && page === best && <rect className="r12c-due" x={x + 1.8} y="21.8" width={width - 3.6} height="26.4" rx="1" />}
          {said !== undefined && claim === said && <rect className={'r12c-mine tone-' + tone(check)}
            x={x - 2} y="18" width={width + 4} height="34" rx="3" />}
        </g>;
      })}
      <path className="r12c-pin" d={'M' + line + ' 10V53'} />
      {check ? <>
        <Card x={3} colour="warm" title="mission needs" value={needs} />
        <Card x={68} colour={tone(check)} title="your spell read" value={answered} />
      </> : <text className="r12c-head tone-plain" x="66" y="76">What should it read?</text>}
    </svg>
  </Frame>;
}

export const errata: Replay = {
  score: 'missions read true.',
  explain(index, cases, checks) {
    const check = checks[index];
    // None is a real answer here: it can mean a retraction, or nothing to read yet.
    if (check.value !== null) {
      const problem = unusable(check, () => word(check) !== undefined, 'a claim as a string, or None');
      if (problem) return problem;
    }
    const { pages, pin, best } = shelf(cases[index]);
    const truth = !best ? 'No reproduced record sits at or before revision ' + pin + ', so the answer is None'
      : 'Revision ' + best[0] + ' is the newest reproduced record at or before ' + pin
        + (best[2] === null ? ' and retracts the claim, so the answer is None' : ', so the mission reads “' + best[2] + '”');
    const skipped = pages.filter(page => !page[1] && page[0] <= pin && (!best || page[0] > best[0])).map(page => String(page[0]));
    const later = pages.filter(page => page[0] > pin).map(page => String(page[0]));
    const aside = skipped.length > 1 ? ', and unreproduced revisions ' + listed(skipped) + ' change nothing'
      : skipped.length ? ', and unreproduced revision ' + skipped[0] + ' changes nothing'
        : later.length > 1 ? ', and revisions ' + listed(later) + ' are after the pin'
          : later.length ? ', and revision ' + later[0] + ' is after the pin' : '';
    if (check.ok) return truth + aside + '. Your spell agrees.';
    const said = word(check);
    if (said === undefined) return truth + aside + '. Your spell read None.';
    if (said === 'None' && cases[index][1] === null) return truth + aside + '. Yours read the word “None”. Return None itself, without quotes.';
    const source = pages.find(page => page[2] === said);
    if (!source) return truth + '. Yours read “' + clip(said, 20) + '”, which is on no page.';
    return truth + '. Yours read “' + said + '”, the claim on revision ' + source[0] + ', which '
      + (source[0] > pin ? 'is after the pin.' : !source[1] ? 'was never reproduced.' : 'a newer reproduced record replaces.');
  },
  View: Shelf,
};
