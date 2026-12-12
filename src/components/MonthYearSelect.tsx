import React, { useMemo } from 'react';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

interface MonthYearSelectProps {
  value: string;
  onChange: (nextValue: string) => void;
  selectClassName?: string;
}

function parseMonthYear(raw: string): { month: string; year: string } {
  const trimmed = (raw || '').trim();
  if (!trimmed) return { month: '', year: '' };

  // Handle ISO date strings like "2026-12-13" or "2026-12"
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})(?:-\d{1,2})?/);
  if (isoMatch) {
    const year = isoMatch[1];
    const monthIndex = Number(isoMatch[2]) - 1;
    const month = MONTHS[monthIndex] || '';
    return { month, year };
  }

  // Handle text strings like "December 2026" or "Flexible (2027)"
  const yearMatch = trimmed.match(/\b(20\d{2})\b/);
  const year = yearMatch ? yearMatch[1] : trimmed.toLowerCase().includes('flexible') ? 'Flexible' : '';

  const foundMonth = MONTHS.find((m) =>
    trimmed.toLowerCase().includes(m.toLowerCase())
  );
  const month = foundMonth || (trimmed.toLowerCase().includes('flexible') ? 'Flexible' : '');

  return { month, year };
}

function formatMonthYear(month: string, year: string): string {
  if (!month && !year) return '';
  if (month === 'Flexible' && (year === 'Flexible' || !year)) return 'Flexible Dates';
  if (month === 'Flexible' && year) return `Flexible Month, ${year}`;
  if (month && year === 'Flexible') return `${month} (Flexible Year)`;
  if (month && year) return `${month} ${year}`;
  return month || year;
}

export const MonthYearSelect: React.FC<MonthYearSelectProps> = ({
  value,
  onChange,
  selectClassName = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary',
}) => {
  const currentYear = new Date().getFullYear();
  const years = useMemo(
    () => [currentYear, currentYear + 1, currentYear + 2, currentYear + 3].map(String),
    [currentYear]
  );

  const { month: parsedMonth, year: parsedYear } = useMemo(
    () => parseMonthYear(value),
    [value]
  );

  // Ensure an older pre-filled year outside the default range still stays selectable
  const yearOptions = useMemo(() => {
    if (parsedYear && parsedYear !== 'Flexible' && !years.includes(parsedYear)) {
      return [parsedYear, ...years];
    }
    return years;
  }, [parsedYear, years]);

  const handleMonthChange = (nextMonth: string) => {
    const resolvedYear = parsedYear || (nextMonth && nextMonth !== 'Flexible' ? String(currentYear) : '');
    onChange(formatMonthYear(nextMonth, resolvedYear));
  };

  const handleYearChange = (nextYear: string) => {
    const resolvedMonth = parsedMonth || (nextYear && nextYear !== 'Flexible' ? 'Flexible' : '');
    onChange(formatMonthYear(resolvedMonth, nextYear));
  };

  return (
    <div className="grid grid-cols-2 gap-3">
      <div>
        <select
          aria-label="Estimated travel month"
          value={parsedMonth}
          onChange={(e) => handleMonthChange(e.target.value)}
          className={selectClassName}
        >
          <option value="">Select Month</option>
          <option value="Flexible">Flexible Month</option>
          {MONTHS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>
      <div>
        <select
          aria-label="Estimated travel year"
          value={parsedYear}
          onChange={(e) => handleYearChange(e.target.value)}
          className={selectClassName}
        >
          <option value="">Select Year</option>
          {yearOptions.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
          <option value="Flexible">Flexible Year</option>
        </select>
      </div>
    </div>
  );
};
