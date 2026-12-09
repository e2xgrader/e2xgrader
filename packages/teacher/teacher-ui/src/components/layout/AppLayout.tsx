import type { ReactNode } from 'react';
import { Footer } from './Footer';
import { TopBar } from './TopBar';

interface Props {
  children: ReactNode;
}

export function AppLayout({ children }: Props) {
  return (
    <div className="min-h-screen flex flex-col bg-page">
      <TopBar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
