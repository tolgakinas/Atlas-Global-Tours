import React from 'react';
import type { TourCompareRow } from '../data/tourComparison';
import { followLink } from '../utils/followLink';

interface TourCompareTableProps {
  /** id of the heading that names the table. */
  labelledBy: string;
  columns: string[];
  rows: TourCompareRow[];
  /** Tailwind minimum width; the table scrolls sideways on narrow screens. */
  minWidth: string;
}

/** Tours side by side, one row each. Scrolls sideways inside its own frame on small screens. */
export const TourCompareTable: React.FC<TourCompareTableProps> = ({ labelledBy, columns, rows, minWidth }) => (
  <div
    className="mt-6 overflow-x-auto rounded-xl border border-border bg-card"
    role="region"
    aria-labelledby={labelledBy}
    tabIndex={0}
  >
    <table className={`w-full ${minWidth} text-left text-sm`}>
      <thead className="border-b border-border bg-muted text-foreground">
        <tr>
          {['Tour', ...columns].map((label) => (
            <th key={label} scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.slug} className="border-b border-border last:border-0 align-top">
            <th scope="row" className="min-w-44 px-4 py-4 font-semibold">
              <a
                href={`/tours/${row.slug}`}
                onClick={(e) => followLink(e, `/tours/${row.slug}`)}
                className="text-primary underline underline-offset-2"
              >
                {row.title}
              </a>
            </th>
            {row.cells.map((cell, i) => (
              <td
                key={columns[i]}
                className={`px-4 py-4 leading-relaxed text-foreground/85 ${cell.length < 16 ? 'whitespace-nowrap' : ''}`}
              >
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
