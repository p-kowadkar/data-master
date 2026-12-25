import { Frame, Note, answer, say, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, Tone, WorkshopCheck } from '../../kit';

type Page = string[];
function read([[pages, folio, limit], wanted]: Fixture) {
  return { pages: pages as Page[], folio: folio as Page, limit: Number(limit), wanted: wanted as number[] };
}

/** The player's list, or nothing when the spell sent back something else. */
function listed(check?: WorkshopCheck) {
  const value = answer(check);
  // A set arrives here as a sorted list, so the type name has to rule it out.
  return Array.isArray(value) && !check?.actual?.startsWith('A value') ? value as unknown[] : undefined;
}

function compare(page: Page, other: Page, name: string) {
  const shared = page.filter(item => other.includes(item));
  const union = page.length + other.length - shared.length;
  return { name, shared, union, score: union ? shared.length / union : 0 };
}

/** The rival that decides each page: the folio, or else the closest earlier page that belongs in the stack. */
function rivals(fixture: Fixture) {
  const { pages, folio, limit, wanted } = read(fixture);
  return pages.map((page, i) => {
    const sealed = compare(page, folio, 'the folio');
    if (sealed.score >= limit) return sealed;
    return wanted.filter(k => k < i).map(k => compare(page, pages[k], 'page ' + k))
      .reduce((best, next) => next.score > best.score ? next : best, sealed);
  });
}

function Press(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const fixture = cases[selected];
  const { pages, folio, limit, wanted } = read(fixture);
  const check = checks?.[selected];
  const sent = listed(check);
  // A list with no page number in it says nothing about where any page goes.
  const kept = sent && (!sent.length || sent.some(item => pages.some((_, i) => item === i))) ? sent : undefined;
  const closest = rivals(fixture);
  const sheets = pages.map((page, i) => {
    const rival = closest[i];
    const stays = kept?.includes(i);
    const tone: Tone = !kept ? 'dim' : stays === wanted.includes(i) ? 'good' : 'bad';
    const stamp = kept ? (stays ? 'to the stack' : 'to the drain') : check ? 'not sorted' : 'waiting';
    return { page, rival, tone, stamp };
  });
  const label = 'A sealed folio reads ' + folio.join(' ') + '. A page is a copy from an overlap of ' + say(limit) + '. '
    + (pages.length ? sheets.map(({ rival, stamp }, i) => 'Page ' + i + ': overlap ' + say(rival.score) + ' with ' + rival.name
      + (kept ? ', your spell sends it ' + stamp : '')).join('. ') + '.' : 'No pages are waiting.')
    + (check && !kept ? ' Your spell sent back no list of page numbers.' : '');
  return <Frame {...props} label="Press runs" keys="Gold words are shared with the closest rival. The white mark on each bar is the limit."
    detail={([[all, , most]]) => <>{(all as Page[]).map(page => page[0]).join(' · ') || 'no pages'}<br />limit {say(Number(most))}</>}>
    <div className="r5a-press" role="group" aria-label={label}>
      <div className="r5a-sheet r5a-folio">
        <p className="r5a-head">sealed folio<span className="r5a-seal" aria-hidden="true" /></p>
        <p className="r5a-words">{folio.map((item, j) => <span key={j}>{item}</span>)}</p>
      </div>
      {sheets.map(({ page, rival, tone, stamp }, i) => <div className={'r5a-sheet tone-' + tone} key={i}>
        <p className="r5a-head">page {i}<span className="r5a-stamp">{stamp}</span></p>
        <p className="r5a-words">{page.map((item, j) =>
          <span key={j} className={rival.shared.includes(item) ? 'shared' : ''}>{item}</span>)}</p>
        <p className="r5a-meter">
          <span><i style={{ width: Math.min(100, rival.score * 100) + '%' }} />
            <b style={{ left: Math.min(100, limit * 100) + '%' }} /></span>
          {say(rival.score)} vs {rival.name}
        </p>
      </div>)}
      {!pages.length && <p>No pages in the press today.</p>}
    </div>
    {sent && <Note>Your spell returned {show(sent, 48)}</Note>}
  </Frame>;
}

export const floodedPress: Replay = {
  score: 'press runs are sorted right.',
  explain(index, cases, checks) {
    const check = checks[index];
    if (check.actual?.startsWith('A value')) {
      return 'Your spell sent back a' + check.actual.slice(1) + '. Return a list of the kept page numbers, in order.';
    }
    const problem = unusable(check, Array.isArray, 'a list of page numbers');
    if (problem) return problem;
    const { pages, limit, wanted } = read(cases[index]);
    const kept = check.value as unknown[];
    if (check.ok) {
      return !pages.length ? 'No pages came in, so nothing is kept.'
        : 'Kept: ' + wanted.length + '. Drained: ' + (pages.length - wanted.length) + '. Your spell sorted every page that way.';
    }
    const stray = kept.find(item => typeof item !== 'number' || !Number.isInteger(item) || item < 0 || item >= pages.length);
    if (stray !== undefined) return 'Return page numbers from 0. Yours includes ' + show(stray, 14) + ', which is not a page here.';
    const closest = rivals(cases[index]);
    const flooded = pages.findIndex((_, i) => kept.includes(i) && !wanted.includes(i));
    const lost = pages.findIndex((_, i) => !kept.includes(i) && wanted.includes(i));
    const at = flooded >= 0 ? flooded : lost;
    if (at < 0) return 'Those are the right pages. List each one once, in page order.';
    const rival = closest[at];
    // An earlier page that is drained itself can look like a lost page without counting against it.
    const drained = flooded >= 0 ? -1
      : pages.findIndex((other, k) => k < at && !wanted.includes(k) && compare(pages[at], other, '').score >= limit);
    return 'Page ' + at + ' and ' + rival.name + ' share ' + rival.shared.length + ' of their ' + rival.union
      + ' different words, an overlap of ' + say(rival.score) + '. That ' + (rival.score >= limit ? 'reaches' : 'is under')
      + ' the limit of ' + say(limit) + ', so page ' + at + (flooded >= 0 ? ' belongs in the drain, but yours keeps it.'
        : ' belongs in the stack, but yours drops it.')
      + (drained < 0 ? '' : ' It does match page ' + drained + ', but that page is drained, so it is no rival.');
  },
  View: Press,
};
