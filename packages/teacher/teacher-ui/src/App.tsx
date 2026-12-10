import { Navigate, Route, Routes } from 'react-router';
import { AssignmentsPage } from '@components/assignments/AssignmentsPage';
import { AppLayout } from '@components/layout/AppLayout';

export function App() {
  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<AssignmentsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppLayout>
  );
}
