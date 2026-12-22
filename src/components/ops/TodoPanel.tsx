import React, { useState } from 'react';
import { BedDouble, Check, CreditCard, IdCard, Mail, MessageSquare, Plane } from 'lucide-react';
import { TODO_TEMPLATE } from '../../utils/emailTemplates';
import type { TodoItem, TodoKind } from '../../utils/opsDesk';
import { CARD, SECONDARY } from './OpsUi';

const KINDS: Array<{ kind: TodoKind; label: string; Icon: typeof Mail }> = [
  { kind: 'inquiry', label: 'Enquiries', Icon: MessageSquare },
  { kind: 'payment', label: 'Payments', Icon: CreditCard },
  { kind: 'passport', label: 'Passports', Icon: IdCard },
  { kind: 'flight', label: 'Flights', Icon: Plane },
  { kind: 'trip', label: 'Trip details', Icon: BedDouble },
];
const FIRST = 8;

interface TodoPanelProps {
  items: TodoItem[];
  loading: boolean;
  onOpen: (item: TodoItem) => void;
  onRemind: (item: TodoItem) => void;
}

/** The team's open jobs with the button that does each one, and the jobs already done. */
export const TodoPanel: React.FC<TodoPanelProps> = ({ items: jobs, loading, onOpen, onRemind }) => {
  const [done, setDone] = useState(false);
  const [filter, setFilter] = useState<TodoKind | null>(null);
  const [all, setAll] = useState(false);
  const items = jobs.filter((i) => i.done === done);
  const shown = items.filter((i) => !filter || i.kind === filter);
  const urgent = items.filter((i) => i.urgent).length;

  return (
    <section aria-label="To do" className={`${CARD} overflow-hidden`}>
      <div className="space-y-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">To do</h2>
          <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 text-xs font-semibold">
            {[false, true].map((value) => (
              <button
                key={String(value)}
                type="button"
                aria-pressed={done === value}
                onClick={() => {
                  setDone(value);
                  setFilter(null);
                  setAll(false);
                }}
                className={`cursor-pointer rounded-md px-3 py-1 tabular-nums ${
                  done === value ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {value ? 'Done' : 'Open'} {jobs.filter((i) => i.done === value).length}
              </button>
            ))}
          </div>
        </div>
        {!done && (
          <p className="text-xs tabular-nums text-slate-500">
            {items.length} open{urgent > 0 && <span className="font-semibold text-red-600 dark:text-red-400"> · {urgent} urgent</span>}
          </p>
        )}
        {items.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {[{ kind: null, label: 'All' }, ...KINDS].map(({ kind, label }) => {
              const count = kind ? items.filter((i) => i.kind === kind).length : items.length;
              if (count === 0) return null;
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={filter === kind}
                  onClick={() => setFilter(kind)}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium tabular-nums ${
                    filter === kind
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {label} {count}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {shown.length === 0 ? (
        <p className="px-5 py-8 text-center text-xs text-slate-500">
          {loading ? 'Loading…' : done ? 'No finished jobs yet.' : 'Nothing to do right now.'}
        </p>
      ) : (
        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
          {(all ? shown : shown.slice(0, FIRST)).map((item) => {
            const Icon = done ? Check : KINDS.find((k) => k.kind === item.kind)!.Icon;
            return (
              <li key={item.id} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <Icon className={`mt-0.5 size-4 shrink-0 ${done ? 'text-emerald-600 dark:text-emerald-400' : item.urgent ? 'text-red-600 dark:text-red-400' : 'text-slate-400'}`} />
                  <div className="min-w-0 break-words text-xs">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {item.title}
                      {item.urgent && <span className="ml-2 font-medium text-red-600 dark:text-red-400">Urgent</span>}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400">
                      <span className="tabular-nums">{item.date}</span> · {item.detail}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-1.5 pl-7 sm:pl-0">
                  {!done && TODO_TEMPLATE[item.kind] && (
                    <button type="button" onClick={() => onRemind(item)} className={SECONDARY}>
                      <Mail className="size-3" /> Remind
                    </button>
                  )}
                  <button type="button" onClick={() => onOpen(item)} className={SECONDARY}>
                    Open
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {shown.length > FIRST && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="w-full cursor-pointer border-t border-slate-200 dark:border-slate-800 px-5 py-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          {all ? 'Show fewer' : `Show all ${shown.length}`}
        </button>
      )}
    </section>
  );
};
