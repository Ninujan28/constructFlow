'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Icon } from '@iconify/react';
import { PageHeader } from '@/components/dashboard/page-header';
import { StatCard } from '@/components/dashboard/stat-card';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatDate, getStatusColor } from '@/lib/utils';

interface DashboardStats {
  inventory: {
    total: number;
    lowStock: number;
    outOfStock: number;
    totalValue: number;
  };
  equipment: {
    total: number;
    operational: number;
    maintenanceDue: number;
    repair: number;
  };
  users: {
    total: number;
    active: number;
  };
  purchases: {
    pending: number;
    thisMonth: number;
  };
  recentActivity: Array<{
    _id: string;
    action: string;
    collection: string;
    userEmail: string;
    timestamp: string;
  }>;
  lowStockItems: Array<{
    _id: string;
    name: string;
    sku: string;
    quantityAvailable: number;
    minimumQuantity: number;
  }>;
  maintenanceDue: Array<{
    _id: string;
    name: string;
    nextMaintenance: string;
  }>;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      try {
        const response = await fetch('/api/dashboard');
        if (response.ok) {
          const data = await response.json();
          setStats(data);
        }
      } catch (error) {
        console.error('Failed to fetch dashboard stats:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="space-y-8">
        <PageHeader
          title="Dashboard"
          description="Welcome back! Here's an overview of your inventory system."
        />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-6">
                <div className="h-24 bg-muted rounded-lg" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        description="Welcome back! Here's an overview of your inventory system."
      />

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Inventory"
          value={stats?.inventory.total || 0}
          description={`${stats?.inventory.lowStock || 0} low stock items`}
          icon="solar:box-bold-duotone"
          iconColor="text-blue-400"
        />
        <StatCard
          title="Equipment"
          value={stats?.equipment.total || 0}
          description={`${stats?.equipment.operational || 0} operational`}
          icon="mdi:bulldozer"
          iconColor="text-indigo-400"
        />
        <StatCard
          title="Active Users"
          value={stats?.users.active || 0}
          description={`${stats?.users.total || 0} total users`}
          icon="solar:users-group-rounded-bold-duotone"
          iconColor="text-emerald-400"
        />
        <StatCard
          title="Pending Orders"
          value={stats?.purchases.pending || 0}
          description={`${stats?.purchases.thisMonth || 0} this month`}
          icon="solar:cart-large-2-bold-duotone"
          iconColor="text-amber-400"
        />
      </div>

      {/* Alerts & Maintenance */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Low Stock Alerts */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-amber-500/10 flex items-center justify-center">
                <Icon icon="solar:danger-triangle-bold-duotone" className="h-5 w-5 text-amber-400" />
              </div>
              <div>
                <CardTitle className="text-base font-serif">Low Stock Alerts</CardTitle>
                <CardDescription className="text-xs">Items that need restocking</CardDescription>
              </div>
            </div>
            <Link href="/inventory?status=low_stock">
              <Button variant="ghost" size="sm" className="text-xs gap-1.5">
                View all
                <Icon icon="solar:arrow-right-linear" className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {stats?.lowStockItems && stats.lowStockItems.length > 0 ? (
              <div className="space-y-2">
                {stats.lowStockItems.slice(0, 5).map((item) => (
                  <div
                    key={item._id}
                    className="flex items-center justify-between p-3 liquid-row rounded-xl"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-lg bg-amber-500/10 flex items-center justify-center">
                        <Icon icon="solar:box-bold-duotone" className="h-4 w-4 text-amber-400" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">{item.name}</p>
                        <p className="text-xs text-muted-foreground">{item.sku}</p>
                      </div>
                    </div>
                    <Badge variant="warning">
                      {item.quantityAvailable} / {item.minimumQuantity}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Icon icon="solar:check-circle-bold-duotone" className="h-10 w-10 text-emerald-400 mb-2" />
                <p className="text-sm text-muted-foreground">All stock levels are healthy</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Maintenance Due */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-blue-500/10 flex items-center justify-center">
                <Icon icon="solar:clock-circle-bold-duotone" className="h-5 w-5 text-blue-400" />
              </div>
              <div>
                <CardTitle className="text-base font-serif">Maintenance Due</CardTitle>
                <CardDescription className="text-xs">Equipment needing attention</CardDescription>
              </div>
            </div>
            <Link href="/equipment?maintenance=due">
              <Button variant="ghost" size="sm" className="text-xs gap-1.5">
                View all
                <Icon icon="solar:arrow-right-linear" className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {stats?.maintenanceDue && stats.maintenanceDue.length > 0 ? (
              <div className="space-y-2">
                {stats.maintenanceDue.slice(0, 5).map((equipment) => (
                  <div
                    key={equipment._id}
                    className="flex items-center justify-between p-3 liquid-row rounded-xl"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
                        <Icon icon="mdi:bulldozer" className="h-4 w-4 text-blue-400" />
                      </div>
                      <p className="text-sm font-medium">{equipment.name}</p>
                    </div>
                    <Badge variant="info">
                      Due: {formatDate(equipment.nextMaintenance)}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Icon icon="solar:check-circle-bold-duotone" className="h-10 w-10 text-emerald-400 mb-2" />
                <p className="text-sm text-muted-foreground">No maintenance due</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <Icon icon="solar:graph-up-bold-duotone" className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <CardTitle className="text-base font-serif">Recent Activity</CardTitle>
              <CardDescription className="text-xs">Latest actions in the system</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {stats?.recentActivity && stats.recentActivity.length > 0 ? (
            <div className="space-y-1">
              {stats.recentActivity.slice(0, 10).map((activity) => (
                <div
                  key={activity._id}
                  className="flex items-center justify-between p-3 rounded-xl hover:bg-[var(--glass-bg)] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      'h-8 w-8 rounded-lg flex items-center justify-center',
                      activity.action.includes('create') && 'bg-emerald-500/10',
                      activity.action.includes('update') && 'bg-blue-500/10',
                      activity.action.includes('delete') && 'bg-red-500/10',
                    )}>
                      <Icon
                        icon={
                          activity.action.includes('create')
                            ? 'solar:add-circle-bold-duotone'
                            : activity.action.includes('update')
                            ? 'solar:pen-bold-duotone'
                            : 'solar:trash-bin-minimalistic-bold-duotone'
                        }
                        className={cn(
                          'h-4 w-4',
                          activity.action.includes('create') && 'text-emerald-400',
                          activity.action.includes('update') && 'text-blue-400',
                          activity.action.includes('delete') && 'text-red-400',
                        )}
                      />
                    </div>
                    <div>
                      <p className="text-sm font-medium capitalize">
                        {activity.action.replace('_', ' ')}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {activity.userEmail} &middot; {activity.collection}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {formatDate(activity.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Icon icon="solar:history-bold-duotone" className="h-10 w-10 text-muted-foreground/40 mb-2" />
              <p className="text-sm text-muted-foreground">No recent activity</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function cn(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}
