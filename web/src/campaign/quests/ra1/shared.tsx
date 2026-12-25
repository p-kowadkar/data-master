import type { ReactNode } from 'react';
import type { Fixture, ReplayProps, WorkshopCheck } from '../../kit';
import { CaseCards } from '../../replay';

/** The drawing, the case cards beside it, and a key underneath them. */
export function Layout({ children, label, detail, verdict, keys, ...props }: ReplayProps & {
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

export const clip = (text: string, limit: number) => text.length > limit ? text.slice(0, limit - 1) + '…' : text;
export const plural = (count: number, thing: string) => count + ' ' + thing + (count === 1 ? '' : 's');
/** “Ada”, “Ada and Bo”, “Ada, Bo and Cy”. */
export const listed = (words: string[]) => words.length < 2 ? words.join('')
  : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];
