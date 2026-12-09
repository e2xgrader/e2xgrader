import { useCourseContext } from '@hooks/context';
import { useSessionExpired } from '@hooks/ui/useSessionExpired';
import { getErrorMessage } from '@/lib/errorMessage';

const READ_ONLY_TEXT =
  'This course is read-only. You can look at everything, but not change anything.';

// Reloads the top window, so JupyterLab (when the app runs in its tab) shows
// Jupyter's login page. Needs the IFrame's
// allow-top-navigation-by-user-activation sandbox flag.
function logInAgain() {
  window.top?.location.reload();
}

// App-wide state (docs/design/teacher-m3b-api-foundation.md §1).
export function TopBar() {
  const { data, error } = useCourseContext();
  const sessionExpired = useSessionExpired();

  // An expired session has its own notice; it is not a course problem.
  const courseText =
    data?.course.title ??
    (error && !sessionExpired ? getErrorMessage(error) : undefined);

  return (
    <header className="bg-primary text-primary-foreground px-10 py-3 text-sm flex items-center justify-between gap-4">
      <div>
        <span className="font-semibold">e2xgrader</span>
        {courseText && <span> · {courseText}</span>}
      </div>

      {sessionExpired && (
        <div role="alert" className="flex items-center gap-3">
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800">
            Session expired
          </span>
          <button
            type="button"
            onClick={logInAgain}
            className="rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors bg-white text-primary hover:bg-primary-subtle"
          >
            Log in again
          </button>
        </div>
      )}

      {!sessionExpired && data?.course.writable === false && (
        <span
          title={READ_ONLY_TEXT}
          className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-900"
        >
          Read-only
        </span>
      )}
    </header>
  );
}
