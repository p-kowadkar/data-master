import { CaseCards } from '../../replay';
import { answer, list, show, unusable } from '../../kit';
import type { Fixture, Replay, ReplayProps, Tone } from '../../kit';

type Args = Record<string, unknown>;
type Rule = string | string[];
type Form = Record<string, Rule>;

function read([[args, form, required], wanted]: Fixture) {
  return { args: args as Args, form: form as Form, required: required as string[], wanted: wanted as string[] };
}
const has = (record: object, name: string) => Object.prototype.hasOwnProperty.call(record, name);
/** Every field on the form, then every field the model added by itself. */
const fieldsOf = (args: Args, form: Form) =>
  [...Object.keys(form), ...Object.keys(args).filter(name => !has(form, name))];
const short = (text: string) => text.length > 8 ? text.slice(0, 7) + '…' : text;
const wants = (rule: Rule) => Array.isArray(rule) ? 'one of ' + rule.join(', ') : rule;
/** Only a name can be quoted back safely: a range or a generator in the list arrives as None. */
const named = (item: unknown) => typeof item === 'string' ? show(item, 14) : 'something else';

function Manifest(props: ReplayProps) {
  const { cases, checks, selected, select } = props;
  const { args, form, required, wanted } = read(cases[selected]);
  const check = checks?.[selected];
  const value = answer(check);
  const report = Array.isArray(value) ? list(value) : undefined;
  const fields = fieldsOf(args, form);
  const strays = (report ?? []).filter(item => typeof item !== 'string' || !fields.includes(item));
  const repeated = report?.find((item, i) => report.indexOf(item) !== i);
  // Every mark can be right while the report is still wrong, so the reason goes under the stamp.
  const note = strays.length ? 'also named ' + named(strays[0])
    : repeated !== undefined ? named(repeated) + ' is listed twice'
      : report && check && !check.ok && report.length === wanted.length && wanted.every(name => report.includes(name))
        ? 'right names, not sorted' : '';
  const bottom = 19 + fields.length * 14;
  // The values each choice field allows are written under the manifest, where there is room for them.
  const choices = fields.flatMap(name => has(form, name) && Array.isArray(form[name]) ? [name + ': ' + (form[name] as string[]).join(' or ')] : []);
  const foot = bottom + choices.length * 8;
  const middle = foot + 17;
  const stamp = !check ? 'awaiting stamp' : !report ? 'NO REPORT' : report.length ? 'REFUSED' : 'STAMPED';
  const tone: Tone = !check ? 'dim' : check.ok ? 'good' : 'bad';
  const rows = fields.map(name => {
    const flagged = report?.includes(name);
    return {
      name, flagged, right: flagged === wanted.includes(name),
      kind: !has(form, name) ? 'no field' : Array.isArray(form[name]) ? 'a choice' : String(form[name]),
      wants: has(form, name) ? wants(form[name]) : '',
      sent: has(args, name) ? show(args[name], 9) : 'nothing',
      needed: required.includes(name),
    };
  });
  const label = 'A booking checked field by field. ' + rows.map(row => row.name + ': the form '
    + (row.kind === 'no field' ? 'has no such field' : 'wants ' + row.wants + (row.needed ? ', required' : ''))
    + ', sent ' + row.sent
    + (report ? ', you ' + (row.flagged ? 'flag' : 'pass') + ' it, which is ' + (row.right ? 'right' : 'wrong') : '')).join('. ')
    + '. ' + (!check ? 'Not checked yet.' : !report ? 'Your spell returned no list.'
      : report.length ? 'Your spell refuses the booking.' : 'Your spell stamps the booking.')
    + (note ? ' Under the stamp: ' + note + '.' : '');
  return <div className="replay">
    <figure>
      <svg className="manifest" viewBox={'0 0 130 ' + (middle + (note ? 24 : 13))} role="img" aria-label={label}>
        <rect className="paper" x="2" y="2" width="126" height={bottom - 2} rx="3" />
        <g className="paper-head">
          <text x="7" y="11">field</text>
          <text x="43" y="11">form</text>
          <text x="75" y="11">sent</text>
          <text x="119" y="11" textAnchor="middle">you</text>
        </g>
        {rows.map((row, i) => {
          const y = 25 + i * 14;
          return <g key={row.name}>
            <path className="paper-rule" d={'M6 ' + (y - 10) + 'H124'} />
            <text x="7" y={y}>{short(row.name)}{row.needed ? '*' : ''}</text>
            <text className={row.kind === 'no field' ? 'paper-odd' : ''} x="43" y={y}>{row.kind}</text>
            <text className={row.sent === 'nothing' ? 'paper-odd' : ''} x="75" y={y}>{row.sent}</text>
            <g className={'paper-mark tone-' + (!report ? 'dim' : row.right ? 'good' : 'bad')}>
              <circle cx="119" cy={y - 2.3} r="5.6" />
              <text x="119" y={y}>{!report ? '?' : row.flagged ? '✕' : '✓'}</text>
            </g>
          </g>;
        })}
        {choices.map((text, i) => <text className="paper-choice" key={text} x="7" y={bottom + 7 + i * 8}>{text}</text>)}
        <g className={'paper-stamp tone-' + tone + (check ? '' : ' waiting')} transform={'rotate(-5 65 ' + middle + ')'}>
          <rect x="24" y={middle - 9} width="82" height="18" rx="4" />
          <text x="65" y={middle + 3.2}>{stamp}</text>
        </g>
        {note && <text className="paper-stray" x="65" y={middle + 20}>{note}</text>}
      </svg>
    </figure>
    <div className="replay-side">
      <CaseCards {...props} label="Bookings"
        detail={([[sent]]) => <small>{Object.keys(sent as Args).length
          ? Object.entries(sent as Args).map(([name, item]) => <span className="paper-line" key={name}>{name} {show(item, 8)}</span>)
          : 'empty call'}</small>}
        verdict={([, due], answered) => !answered ? ((due as string[]).length ? 'Refuse it' : 'Stamp it')
          : answered.ok ? ((due as string[]).length ? 'Refused' : 'Stamped')
            : !Array.isArray(answered.value) ? 'No report' : answered.value.length ? 'Wrong report' : 'Stamped it'} />
      {select && <p className="replay-key">* is required. ✕ means your spell named the field, ✓ means it let it by. Coral marks are wrong calls.</p>}
    </div>
  </div>;
}

export const stamp: Replay = {
  score: 'bookings are judged right.',
  explain(index, cases, checks) {
    const check = checks[index];
    const problem = unusable(check, Array.isArray, 'a list of field names');
    if (problem) return problem;
    const { args, form, wanted } = read(cases[index]);
    const why = (name: string) => !has(args, name) ? name + ' (required, not sent)'
      : !has(form, name) ? name + ' (not on the form)'
        : name + ' (sent ' + show(args[name], 9) + ', wants ' + wants(form[name]) + ')';
    const truth = !wanted.length ? 'Every field here is fine, so the list should be empty and the booking gets its stamp.'
      : 'The bad ' + (wanted.length === 1 ? 'field is ' : 'fields are ') + wanted.map(why).join(', ') + '.';
    if (check.ok) return truth + ' Your report says the same.';
    const got = list(check.value);
    const fields = fieldsOf(args, form);
    const strays = got.filter(item => typeof item !== 'string' || !fields.includes(item));
    const missed = wanted.filter(name => !got.includes(name));
    const extra = fields.filter(name => got.includes(name) && !wanted.includes(name));
    const twice = got.find((item, i) => got.indexOf(item) !== i);
    const fault = strays.length ? 'Yours lists ' + named(strays[0]) + ', which is not a field here.'
      : missed.length ? (got.length ? 'Yours lets ' + missed[0] + ' through.' : 'Yours lists nothing, so this booking would run.')
        : extra.length ? 'Yours refuses ' + extra[0] + ', which is fine as it is.'
          : twice !== undefined ? 'Yours names ' + named(twice) + ' twice.'
            : 'Yours has the right names, but not in sorted order.';
    return truth + ' ' + fault;
  },
  showcase: 2,
  View: Manifest,
};
