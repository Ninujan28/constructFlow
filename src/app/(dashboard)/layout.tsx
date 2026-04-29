'use client';

import { SessionProvider } from 'next-auth/react';
import { Sidebar } from '@/components/dashboard/sidebar';
import { Navbar } from '@/components/dashboard/navbar';
import { PageTransition } from '@/components/page-transition';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SessionProvider>
      <div className="min-h-screen gradient-bg">
        {/* Aurora glow element */}
        <div className="aurora-glow" />
        <Sidebar />
        <div className="lg:pl-[17.5rem] relative z-10">
          <Navbar />
          <main className="px-4 pb-4 lg:px-8 lg:pb-8">
            <PageTransition>
              {children}
            </PageTransition>
          </main>
        </div>
      </div>
    </SessionProvider>
  );
}
