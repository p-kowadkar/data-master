import { Tokens, show, unusable, verdict } from '../../kit';
import type { Chip, Fixture, Replay, ReplayProps, WorkshopCheck } from '../../kit';
import { Layout, clip, plural } from './shared';

type Look = [string, string];
function read([[want, example, looks, limit], wanted]: Fixture) {
  const [old, words] = example as [string, string];
  const all = looks as Look[];
  const stop = limit as number;
  // The look the scout should stop on, or -1 when the orders end first.
  const at = all.slice(0, stop).findIndex(([, state]) => state === want);
  return { want: String(want), old, words, looks: all, limit: stop, at, wanted: String(wanted) };
}
/** A string the spell returned. A float such as nan also arrives as text, but without Python's quotes. */
const word = (check?: WorkshopCheck) =>
  typeof check?.value === 'string' && /^['"]/.test(check.actual ?? '') ? check.value : undefined;

function SealedOrders(props: ReplayProps) {
  const { cases, checks, selected } = props;
  const { want, old, words, looks, limit, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const said = word(check);
  const named = said?.split(' ') ?? [];
  const due = wanted.split(' ');
  const late = (pier: string) => looks.findIndex(([name]) => name === pier) >= limit;
  const reply: Chip[] = named.map((text, i) => {
    const right = check!.ok || text === due[i];
    return {
      text: clip(text, 12), tone: right ? 'good' : 'bad',
      sub: right ? undefined : late(text) ? 'past the limit' : text === old ? 'example’s pier' : undefined,
    };
  });
  const look = (tone: 'cool' | 'dim') => ([pier, state]: Look): Chip =>
    ({ text: pier, sub: state, tone: state === want && tone === 'cool' ? 'warm' : tone, mark: named.includes(pier) });
  const after = looks.slice(limit);
  const sent = !check ? ' Not cast yet.' : said === undefined ? ' Your spell sent no words.' : ' Your scout says “' + said + '”.';
  return <Layout {...props} label="Sealed orders"
    detail={fixture => {
      const item = read(fixture);
      return <>want {item.want} · stop after {item.limit}<br />{item.looks.map(([pier]) => pier).join(' ')}</>;
    }}
    verdict={(fixture, result) => verdict(fixture[1], result)}
    keys="Gold: a pier in the wanted state. Outlined: a pier your scout named. Dim: past the stop.">
    <Tokens label={'The example reply for ' + old + ' is “' + words + '”. Find a ' + want + ' pier in at most ' + plural(limit, 'look')
      + '. Piers: ' + looks.map(([pier, state]) => pier + ' ' + state).join(', ') + '.' + sent} rows={[
      {
        name: 'the example says',
        items: words.split(' ').map((text): Chip => text === old ? { text, sub: 'its pier', tone: 'plain', mark: true } : { text, tone: 'plain' }),
      },
      { name: 'want ' + want + ', stop after ' + limit, items: looks.slice(0, limit).map(look('cool')), empty: 'no looks' },
      ...(after.length ? [{ name: 'past the stop', items: after.map(look('dim')) }] : []),
      {
        name: 'your scout says', items: reply,
        empty: !check ? 'cast to hear the reply' : check.value === undefined ? 'no answer' : clip(show(check.value), 20),
      },
    ]} />
  </Layout>;
}

export const orders: Replay = {
  score: 'orders are followed.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, () => word(check) !== undefined, 'the reply, as a string');
    if (problem) return problem;
    const { want, old, words, looks, limit, at, wanted } = read(cases[index]);
    const due = at >= 0 ? looks[at][0] : undefined;
    const truth = due === undefined
      ? 'No pier within ' + plural(limit, 'look') + ' is ' + want + ', so the reply is “hold”.'
      : 'The scout stops at look ' + (at + 1) + ', ' + due + ', and says it the example’s way: “' + wanted + '”.';
    if (check.ok) return truth;
    const said = word(check)!;
    if (said === words && due !== old) return truth + ' Yours repeated the example, so it named ' + old + '.';
    const late = looks.findIndex(([pier], i) => i >= limit && said.split(' ').includes(pier));
    if (late >= 0) return truth + ' Yours named ' + looks[late][0] + ', look ' + (late + 1) + ', after the orders said to stop.';
    if (said === 'hold') return truth + ' Yours gave up with “hold”.';
    return truth + ' Yours said “' + clip(said, 40) + '”.';
  },
  View: SealedOrders,
};
