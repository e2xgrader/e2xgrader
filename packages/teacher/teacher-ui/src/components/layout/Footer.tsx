import { useCourseContext } from '@hooks/context';

export function Footer() {
  const { data } = useCourseContext();
  if (!data) return null;

  const { e2xgrader, backend } = data.versions;
  return (
    <footer className="px-10 py-4 text-xs text-gray-400">
      e2xgrader {e2xgrader} · {backend.name} {backend.version}
    </footer>
  );
}
