import { show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, Tone, WorkshopCheck } from '../../kit';
import { CaseCards } from '../../replay';
import { isText, plural } from './shared';

/** The checker copies at most this much of a returned string. */
const COPY = 200;
/** Lines drawn from the top and from the bottom of a very long page. The ending is what matters. */
const HEAD = 9;
const TAIL = 5;

function read([args, wanted]: Fixture) {
  const [examples, request] = args as [[string, string][], string];
  return { examples, request, wanted: wanted as string };
}
const pageOf = (check?: WorkshopCheck) => isText(check) ? check!.value as string : undefined;
const short = (text: string, limit = 48) => text.length > limit ? text.slice(0, limit - 1) + '…' : text;

/** What this toy herald writes next. He only carries on from wherever the page stops. */
function carriesOn(page: string, request: string, right: boolean): { kind: string; text: string; tone: Tone } {
  if (page.length >= COPY) return { kind: 'long', text: 'the page runs past what can be drawn here', tone: 'bad' };
  if (!page.trim()) return { kind: 'blank', text: 'whatever he likes, since there is nothing to carry on from', tone: 'bad' };
  const lines = page.trimEnd().split('\n');
  const last = lines[lines.length - 1];
  const above = lines[lines.length - 2];
  if (last.trim() === 'A:') {
    // A request written a little differently still gets answered, but the page is not the one ordered.
    if (above?.includes(request)) {
      return right ? { kind: 'answer', text: 'an answer to “' + short(request, 30) + '”', tone: 'good' }
        : { kind: 'off', text: 'an answer, though the page above is not as ordered', tone: 'warm' };
    }
    return { kind: 'stray', text: above === undefined ? 'an answer to no question at all' : 'an answer to the wrong line', tone: 'bad' };
  }
  if (last.startsWith('A: ')) return { kind: 'more', text: 'Q: …? a question nobody asked', tone: 'bad' };
  if (last.startsWith('Q:')) return { kind: 'more', text: 'Q: …? yet another question', tone: 'bad' };
  return { kind: 'drift', text: 'more of whatever the page ends with', tone: 'bad' };
}

function HeraldPage(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { examples, request } = read(cases[selected]);
  const check = checks?.[selected];
  const page = pageOf(check);
  const lines = page === undefined ? [] : page.split('\n');
  const cut = lines.length > HEAD + TAIL;
  const rows = lines.map((text, i) => ({ text, i })).filter(row => !cut || row.i < HEAD || row.i >= lines.length - TAIL);
  const next = page === undefined ? undefined : carriesOn(page, request, !!check?.ok);
  const label = page === undefined
    ? (check ? 'Your spell sent back no page. ' : 'The page is empty. ')
      + 'You hold ' + plural(examples.length, 'finished example') + ' and the request “' + request + '”.'
    : (page ? 'Your page has ' + plural(lines.length, 'line') + '. '
      + rows.map(row => 'Line ' + (row.i + 1) + ': ' + (row.text ? short(row.text) : 'blank') + '.').join(' ')
      : 'Your page is empty.') + ' This toy herald then writes ' + next!.text + '.';
  return <div className="replay wide">
    <figure>
      <div className="r6a-page" role="group" aria-label={label}>
        <p className="r6a-head">{page === undefined ? 'what you have' : 'the herald’s page'}</p>
        {page === undefined ? <ul>
          {examples.map(([q, a], i) => <li key={i} className="r6a-given">{q} <b>{a}</b></li>)}
          {!examples.length && <li className="r6a-given">no finished examples</li>}
          <li className="r6a-ask">new request: {request}</li>
        </ul> : <ol>
          {rows.map((row, at) => <li key={row.i} value={row.i + 1}
            className={(row.text === 'Q: ' + request ? 'r6a-ask' : row.text.startsWith('A') ? 'r6a-reply' : '')
              + (cut && at === HEAD ? ' r6a-skip' : '')}>
            {row.text ? short(row.text) : <em>blank line</em>}
          </li>)}
        </ol>}
        {next && <p className={'r6a-next tone-' + next.tone}><small>the page ends, and he carries on</small>{next.text}</p>}
      </div>
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Requests" detail={fixture => {
        const item = read(fixture);
        return <small>{short(item.request, 22)}<br />{plural(item.examples.length, 'example')}</small>;
      }} verdict={(fixture, result) => {
        if (!result) return 'Needs an answer';
        if (result.ok) return 'He answers';
        const text = pageOf(result);
        if (text === undefined) return 'No page';
        const kind = carriesOn(text, read(fixture).request, false).kind;
        return kind === 'more' ? 'He asks more' : 'Wrong page';
      }} />
      {props.select && <p className="replay-key">A toy herald: he only continues the last thing on the page. A real base model makes such moves likely, not certain.</p>}
    </div>
  </div>;
}

/** The one thing most wrong with a page that failed. */
function faultIn(page: string, request: string, examples: number) {
  if (!page.trim()) return 'Yours is a blank page.';
  if (page.endsWith('\n')) return 'Yours has a line break after its last line.';
  const lines = page.split('\n');
  const last = lines[lines.length - 1];
  const above = lines[lines.length - 2];
  const asks = 'Q: ' + request;
  if (last === 'A:') {
    if (above === undefined) return 'Yours is a bare “A:” with no question above it.';
    if (above !== asks) {
      return above.includes(request) ? 'Yours has the request above its “A:”, but that line is not exactly “' + asks + '”.'
        : 'Yours opens “A:” under a different line, so any answer would be to the wrong thing.';
    }
    if (lines.includes('')) return 'Yours ends well but has a blank line in it.';
    if (!examples) return 'Yours ends well, but nothing belongs above that request.';
    return lines.length === 2 ? 'Yours ends well, but shows no example above the request.'
      : 'Yours ends well, but the lines above are not those examples, each once and in order.';
  }
  if (last.startsWith('A: ') && last.slice(3).trim()) {
    return last.includes(request) ? 'Yours puts the request on an “A:” line, as though it were already an answer.'
      : 'Yours ends on the finished answer “' + short(last, 30) + '”, so a text continuer would likely start a new question.';
  }
  if (last.trim() === 'A:') return 'Yours has a stray space around the last “A:”.';
  if (last.startsWith('Q:')) {
    return last.includes('A:') ? 'Yours has the question and its “A:” on one line, not two.'
      : 'Yours stops at a question with no “A:” under it, so he may well write another question.';
  }
  return 'Yours ends with ' + show(short(last, 30), 34) + ', which leaves no open “A:” for him to fill.';
}

export const herald: Replay = {
  score: 'pages are laid out right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const { examples, request } = read(cases[index]);
    const problem = unusable(check, () => isText(check), 'the page as one piece of text');
    if (problem) return problem;
    const page = check.value as string;
    const count = examples.length ? plural(examples.length, 'finished example') : '';
    if (check.ok) {
      return (count ? 'Your page shows ' + count + ' and stops' : 'With no examples to show, your page stops')
        + ' at a bare “A:” under “Q: ' + request + '”, so an answer is the natural next thing.';
    }
    const goal = count ? 'The page should show ' + count + ', then “Q: ' + request + '” and a bare “A:”.'
      : 'With no examples, the page is just “Q: ' + request + '” and a bare “A:”.';
    return goal + ' ' + (page.length >= COPY ? 'Yours runs far longer than that.' : faultIn(page, request, examples.length));
  },
  View: HeraldPage,
};
