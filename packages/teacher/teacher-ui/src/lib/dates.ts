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
