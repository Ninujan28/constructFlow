'use client';

import { useState } from 'react';
import { Icon } from '@iconify/react';
import { Button } from '@/components/ui/button';
import { Sidebar } from './sidebar';

export function Navbar() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <>
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      
      <header className="sticky top-0 z-30 flex h-14 items-center gap-4 px-4 lg:px-8">
        {/* Mobile menu button */}
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={() => setSidebarOpen(true)}
        >
          <Icon icon="solar:hamburger-menu-bold" className="h-5 w-5" />
        </Button>

        <div className="flex-1" />
      </header>
    </>
  );
}
