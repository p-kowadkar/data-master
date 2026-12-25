import type { ReactNode } from 'react';
import { CaseCards } from '../../replay';
import type { Fixture, ReplayProps, WorkshopCheck } from '../../kit';

/** The spell's list. A set also arrives as a list, so the type name has to rule it out. */
export const listOf = (check?: WorkshopCheck) =>
  Array.isArray(check?.value) && !check.actual?.startsWith('A value') ? check.value as unknown[] : undefined;

/** Text cut to fit a small space. */
export const clip = (text: string, limit: number) => text.length > limit ? text.slice(0, limit - 1) + '…' : text;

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
