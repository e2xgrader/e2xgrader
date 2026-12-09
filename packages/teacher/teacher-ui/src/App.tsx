import { Navigate, Route, Routes } from 'react-router';
import { AppLayout } from '@components/layout/AppLayout';
import { StartPage } from '@components/start/StartPage';

export function App() {
  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<StartPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppLayout>
  );
}
