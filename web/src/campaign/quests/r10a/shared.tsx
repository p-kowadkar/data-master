import type { ReactNode } from 'react';
import { CaseCards } from '../../replay';
import { show } from '../../kit';
import type { Fixture, ReplayProps, WorkshopCheck } from '../../kit';

/** Text cut to fit a small space. */
export const clip = (text: string, limit: number) => text.length > limit ? text.slice(0, limit - 1) + '…' : text;
/** A note or pixel without the quotes Python would print around it. */
export const word = (value: unknown) => typeof value === 'string' ? value : show(value, 10);
export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export const many = (count: number, name: string, plural = name + 's') => count + ' ' + (count === 1 ? name : plural);
/** How many entries a list from a spell has. Only the first 64 reach a replay. */
export const tally = (count: number, name: string, plural?: string) => (count >= 64 ? 'at least ' : '') + many(count, name, plural);

/** A drawing with its case cards beside it. Each quest writes its own last line for a card. */
export function Stage({ children, label, detail, verdict, keys, ...props }: ReplayProps & {
  children: ReactNode; label: string; detail: (fixture: Fixture) => ReactNode;
  verdict: (fixture: Fixture, check?: WorkshopCheck) => string; keys?: ReactNode;
}) {
  return <div className="replay">
    <figure>{children}</figure>
    <div className="replay-side">
      <CaseCards {...props} label={label} detail={fixture => <small>{detail(fixture)}</small>} verdict={verdict} />
      {props.select && keys && <p className="replay-key">{keys}</p>}
    </div>
  </div>;
}

/** A painted bird. One without a hue has lost its colour and its note. */
export function Bird({ x, y, hue }: { x: number; y: number; hue?: number }) {
  return <g transform={'translate(' + x + ' ' + y + ')'}
    className={'r10a-bird ' + (hue === undefined ? 'r10a-grey' : 'r10a-hue' + hue % 3)}>
    <path d="M-3 1-8-1-6.5 4z" />
    <ellipse cx="0" cy="1.2" rx="4.6" ry="3.6" />
    <circle cx="2.6" cy="-2.2" r="3" />
    <path className="r10a-beak" d="M5.2-3.2 8.2-2 5.2-.8z" />
    <circle className="r10a-eye" cx="3.6" cy="-2.8" r=".8" />
    {hue !== undefined && <g className="r10a-tune">
      <ellipse cx="-4.6" cy="-5" rx="1.7" ry="1.3" /><path d="M-3.2-5.2V-10.4L-.6-9" />
    </g>}
  </g>;
}
