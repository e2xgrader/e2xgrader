// Due dates arrive in UTC (ISO 8601) and are shown in the browser's time zone
// and locale (docs/design/teacher-m4-assignments.md §2.1).

const duedateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short'
});

export function formatDuedate(duedate: string | null): string {
  return duedate === null
    ? 'No due date'
    : duedateFormat.format(new Date(duedate));
}

// <input type="datetime-local"> gives local time without a zone, e.g.
// "2026-12-18T23:59". Date reads that form as local time; toISOString() turns
// it into UTC with "Z", which the API needs. Empty means no due date.
export function fromDateTimeLocal(value: string): string | null {
  return value === '' ? null : new Date(value).toISOString();
}

// The other way: a UTC due date as the input's local "YYYY-MM-DDTHH:mm".
export function toDateTimeLocal(duedate: string | null): string {
  if (duedate === null) return '';
  const date = new Date(duedate);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}
