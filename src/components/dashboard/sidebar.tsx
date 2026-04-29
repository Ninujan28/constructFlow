'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { cn, formatDateTime } from '@/lib/utils';
import { Icon } from '@iconify/react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ThemeToggle } from '@/components/theme-toggle';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

interface SidebarAlert {
  _id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

interface AlertsResponse {
  data?: SidebarAlert[];
  total?: number;
  error?: string;
}

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: 'solar:chart-square-bold-duotone', roles: ['superadmin', 'admin'] },
  { name: 'Inventory', href: '/inventory', icon: 'solar:box-bold-duotone', roles: ['superadmin', 'admin'] },
  { name: 'Equipment', href: '/equipment', icon: 'mdi:bulldozer', roles: ['superadmin', 'admin'] },
  { name: 'Categories', href: '/categories', icon: 'solar:tag-horizontal-bold-duotone', roles: ['superadmin', 'admin'] },
  { name: 'Purchase Orders', href: '/purchases', icon: 'solar:document-text-bold-duotone', roles: ['superadmin', 'admin'] },
  { name: 'Borrowings', href: '/borrowings', icon: 'solar:hand-money-bold-duotone', roles: ['superadmin', 'admin'] },
  { name: 'Users', href: '/users', icon: 'solar:users-group-rounded-bold-duotone', roles: ['superadmin'] },
  { name: 'Alerts', href: '/alerts', icon: 'solar:bell-bold-duotone', roles: ['superadmin', 'admin'] },
  { name: 'Reports', href: '/reports', icon: 'solar:graph-up-bold-duotone', roles: ['superadmin', 'admin'] },
];

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const userId = session?.user?.id;
  const userRole = session?.user?.role || 'admin';
  const [alerts, setAlerts] = useState<SidebarAlert[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isAlertsLoading, setIsAlertsLoading] = useState(false);

  const filteredNavigation = navigation.filter((item) =>
    item.roles.includes(userRole)
  );

  const fetchNotifications = useCallback(async () => {
    if (!userId) return;

    setIsAlertsLoading(true);
    try {
      const [latestRes, unreadRes] = await Promise.all([
        fetch('/api/alerts?page=1&limit=5', { cache: 'no-store' }),
        fetch('/api/alerts?page=1&limit=1&isRead=false', { cache: 'no-store' }),
      ]);

      const [latestData, unreadData]: [AlertsResponse, AlertsResponse] = await Promise.all([
        latestRes.json(),
        unreadRes.json(),
      ]);

      if (!latestRes.ok || !unreadRes.ok) {
        throw new Error(latestData.error || unreadData.error || 'Failed to fetch notifications');
      }

      setAlerts(Array.isArray(latestData.data) ? latestData.data : []);
      setUnreadCount(typeof unreadData.total === 'number' ? unreadData.total : 0);
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    } finally {
      setIsAlertsLoading(false);
    }
  }, [userId]);

  const markNotificationAsRead = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/alerts/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isRead: true }),
      });

      if (!res.ok) {
        throw new Error('Failed to mark notification as read');
      }

      setAlerts((prev) =>
        prev.map((alert) => (alert._id === id ? { ...alert, isRead: true } : alert))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  }, []);

  useEffect(() => {
    void fetchNotifications();
  }, [fetchNotifications]);

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed top-3 left-3 z-50 h-[calc(100vh-1.5rem)] w-64 glass-sidebar transform transition-transform duration-300 ease-in-out lg:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-full flex-col">
          {/* Header – Logo & App Name */}
          <div className="flex h-16 items-center justify-between px-5 border-b border-[var(--glass-border)]">
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/20">
                <Icon icon="solar:shield-keyhole-bold" className="w-5 h-5 text-white" />
              </div>
              <span className="font-serif font-bold text-lg tracking-tight">ConstructFlow</span>
            </Link>
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={onClose}
            >
              <Icon icon="solar:close-circle-bold" className="h-5 w-5" />
            </Button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto px-3 py-4">
            <p className="px-3 mb-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
              Menu
            </p>
            <ul className="space-y-1">
              {filteredNavigation.map((item) => {
                const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
                return (
                  <li key={item.name}>
                    <Link
                      href={item.href}
                      onClick={onClose}
                      className={cn(
                        'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200',
                        isActive
                          ? 'nav-item-active'
                          : 'text-muted-foreground hover:bg-[rgba(255,255,255,0.04)] hover:text-foreground'
                      )}
                    >
                      <Icon icon={item.icon} className="h-[20px] w-[20px]" />
                      {item.name}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Theme Toggle – above footer */}
          <div className="px-6 pb-2 flex justify-start">
            <ThemeToggle />
          </div>

          {/* Footer – Profile & Notifications in one row */}
          <div className="px-3 py-3 border-t border-[var(--glass-border)]">
            <div className="flex items-center gap-3 px-3">
              {/* Profile */}
              <Link href="/profile" className="flex items-center gap-2.5 min-w-0 flex-1 group">
                <Avatar className="h-8 w-8 shrink-0">
                  <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                    {session?.user?.name
                      ? session.user.name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)
                      : 'U'}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col min-w-0">
                  <span className="truncate text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                    {session?.user?.name || 'User'}
                  </span>
                  <span className="truncate text-[11px] text-muted-foreground/70">
                    {session?.user?.role ? session.user.role.charAt(0).toUpperCase() + session.user.role.slice(1) : 'User'}
                  </span>
                </div>
              </Link>

              {/* Notifications */}
              <DropdownMenu
                onOpenChange={(open) => {
                  if (open) {
                    void fetchNotifications();
                  }
                }}
              >
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="relative h-9 w-9 shrink-0">
                    <Icon icon="solar:bell-bold-duotone" className="h-[20px] w-[20px]" />
                    {unreadCount > 0 && (
                      <Badge className="absolute -top-1 -right-1 h-4 min-w-4 px-1 flex items-center justify-center text-[10px]">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </Badge>
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-80">
                  <DropdownMenuLabel>Notifications</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {isAlertsLoading ? (
                    <DropdownMenuItem disabled className="p-3 text-sm text-muted-foreground">
                      Loading notifications...
                    </DropdownMenuItem>
                  ) : alerts.length === 0 ? (
                    <DropdownMenuItem disabled className="p-3 text-sm text-muted-foreground">
                      No notifications yet
                    </DropdownMenuItem>
                  ) : (
                    alerts.map((alert) => (
                      <DropdownMenuItem
                        key={alert._id}
                        className="flex flex-col items-start gap-1 p-3"
                        onSelect={() => {
                          if (!alert.isRead) {
                            void markNotificationAsRead(alert._id);
                          }
                        }}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <div className="font-medium">{alert.title}</div>
                          {!alert.isRead && <span className="h-2 w-2 rounded-full bg-primary" />}
                        </div>
                        <div className="text-sm text-muted-foreground break-words">{alert.message}</div>
                        <div className="text-xs text-muted-foreground/80">
                          {formatDateTime(alert.createdAt)}
                        </div>
                      </DropdownMenuItem>
                    ))
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/alerts" className="w-full text-center text-primary">View all notifications</Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
