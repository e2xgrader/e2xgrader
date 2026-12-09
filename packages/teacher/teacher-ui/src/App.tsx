import { Navigate, Route, Routes } from 'react-router';
import { StartPage } from '@components/start/StartPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<StartPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
