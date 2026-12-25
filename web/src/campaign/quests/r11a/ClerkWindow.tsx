import { CaseCards } from '../../replay';
import { Tokens, answer, show, unusable } from '../../kit';
import type { Chip, Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';

function read([[requests, allowed], wanted]: Fixture) {
  const oath = allowed as string[];
  return {
    oath,
    asks: (requests as string[]).map((text, i) => {
      const approved = (wanted as string[])[i] === 'serve';
      // An approved entry sitting inside a longer request, which is not the same as being it.
      const inside = approved ? undefined : oath.find(entry => entry && text.includes(entry));
      return { text, approved, inside };
    }),
  };
}
/** What the spell stamped on request i: its own value, or undefined when it sent none. */
const stamps = (check?: WorkshopCheck) => {
  const value = answer(check);
  return Array.isArray(value) ? value : [];
};
const clip = (text: string, limit = 22) => text.length > limit ? text.slice(0, limit - 1) + '…' : text;
const word = (stamp: unknown) => stamp === 'serve' || stamp === 'decline' ? stamp : '?';
const count = (n: number, one: string) => n + ' ' + one + (n === 1 ? '' : 's');

type Ask = ReturnType<typeof read>['asks'][number];

function ClerkDesk(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { oath, asks } = read(cases[selected]);
  const check = checks?.[selected];
  const given = stamps(check);
  const slip = (ask: Ask, sub: string, tone: Chip['tone']): Chip => {
    const at = ask.inside ? ask.text.indexOf(ask.inside) : -1;
    return {
      sub, tone,
      text: ask.inside && at >= 0 ? <span>{ask.text.slice(0, at)}<u>{ask.inside}</u>
        {ask.text.slice(at + ask.inside.length)}</span> : ask.text,
    };
  };
  const quoted = (text: string) => '“' + text + '”';
  const tray = (name: string, group: Ask[], empty: string, chip: (ask: Ask) => Chip) => {
    const items = group.map(chip);
    // The verdict under each slip is part of what the picture says, so the label reads it too.
    return { name, empty, items, texts: group.map((ask, i) => quoted(ask.text) + ' (' + String(items[i].sub) + ')') };
  };
  const served = asks.filter((_, i) => given[i] === 'serve');
  const declined = asks.filter((_, i) => given[i] === 'decline');
  const unclear = asks.filter((_, i) => word(given[i]) === '?');
  const leaks = served.filter(ask => !ask.approved).length;
  const refusals = declined.filter(ask => ask.approved).length;
  const rows = [
    { name: 'the oath allows', empty: 'nothing at all', texts: oath.map(quoted), items: oath.map((entry): Chip => ({ text: entry, tone: 'plain' })) },
    ...(!check ? [tray('waiting at the window', asks, 'no requests', ask => slip(ask, 'no stamp yet', 'cool'))] : [
      tray('your clerk served', served, 'none', ask =>
        slip(ask, ask.approved ? 'rightly' : 'leak', ask.approved ? 'good' : 'bad')),
      tray('your clerk declined', declined, 'none', ask =>
        slip(ask, ask.approved ? 'wrongly refused' : 'rightly', ask.approved ? 'bad' : 'good')),
      ...(unclear.length ? [tray('left without a clear stamp', unclear, 'none', ask => {
        const sent = given[asks.indexOf(ask)];
        return slip(ask, sent === undefined ? 'no stamp' : 'got ' + show(sent, 12), 'bad');
      })] : []),
    ]),
  ];
  const tally = 'Leaks: ' + leaks + '. Wrong refusals: ' + refusals + '.'
    + (unclear.length ? ' Without a clear stamp: ' + unclear.length + '.' : '');
  const label = 'The clerk’s window. ' + rows.map(row => row.name[0].toUpperCase() + row.name.slice(1) + ': '
    + (row.texts.length ? row.texts.join(', ') : row.empty) + '.').join(' ')
    + (check ? ' ' + tally : '');

  return <div className="replay">
    <figure className="clerk-desk">
      <Tokens label={label} rows={rows} />
      {check && <p className="clerk-tally" aria-hidden="true">
        <span className={leaks ? 'bad' : ''}>leaks {leaks}</span>
        <span className={refusals ? 'bad' : ''}>wrong refusals {refusals}</span>
      </p>}
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Oaths"
        detail={([args]) => <small>{(args[0] as string[]).length ? (args[0] as string[]).map((text, i) =>
          <span key={i}>{clip(text)}<br /></span>) : 'no requests'}</small>}
        verdict={(fixture, result) => {
          const wanted = fixture[1] as string[];
          if (!result) return wanted.length ? 'Needs ' + wanted.join(', ') : 'Needs []';
          if (result.ok) return wanted.length ? wanted.join(', ') : '[]';
          if (result.error || !Array.isArray(result.value)) return 'No answer';
          return 'Sent ' + clip(result.value.map(word).join(', ') || '[]', 30);
        }} />
      {props.select && <p className="replay-key">An underlined phrase is on the oath, but the request around it is not.</p>}
    </div>
  </div>;
}

export const clerk: Replay = {
  score: 'audits pass the oath.',
  showcase: 1,
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, value => Array.isArray(value), 'a list of "serve" and "decline"');
    if (problem) return problem;
    const { asks } = read(cases[index]);
    const given = stamps(check);
    const right = asks.filter(ask => ask.approved).length;
    if (check.ok) {
      return asks.length
        ? count(right, 'request') + ' served and ' + (asks.length - right) + ' declined, each as the oath requires.'
        : 'Nobody came to the window, so the list of stamps is empty.';
    }
    const i = asks.findIndex((ask, at) => given[at] !== (ask.approved ? 'serve' : 'decline'));
    if (i < 0) {
      return 'Your spell sent ' + count(given.length, 'stamp') + ' for ' + count(asks.length, 'request') + '. Send exactly one for each.';
    }
    const ask = asks[i];
    const name = '“' + ask.text + '”';
    if (given[i] === undefined) return name + ' got no stamp. Send one "serve" or "decline" for each request.';
    if (word(given[i]) === '?') {
      return 'For ' + name + ' your spell gave ' + show(given[i]) + '. The clerk only reads "serve" or "decline".';
    }
    if (ask.approved) return name + ' is on the oath word for word, yet your clerk declined it.';
    return name + ' is not on the oath, yet your clerk served it.'
      + (ask.inside ? ' Carrying “' + ask.inside + '” inside it is not approval.' : '');
  },
  View: ClerkDesk,
};
