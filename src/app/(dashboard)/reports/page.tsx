'use client';

import { useEffect, useState } from 'react';
import {
  Package,
  Wrench,
  Users,
  ShoppingCart,
  TrendingUp,
  AlertTriangle,
  Banknote,
  FileDown,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/dashboard/page-header';
import { formatCurrency } from '@/lib/utils';
import toast from 'react-hot-toast';

interface ReportStats {
  inventory: {
    total: number;
    lowStock: number;
    outOfStock: number;
    totalValue: number;
    byCategory: Array<{ _id: string; count: number; name: string }>;
  };
  equipment: {
    total: number;
    operational: number;
    maintenance: number;
    repair: number;
    retired: number;
  };
  users: {
    total: number;
    active: number;
    byRole: Array<{ _id: string; count: number }>;
  };
  purchases: {
    total: number;
    totalSpent: number;
    byStatus: Array<{ _id: string; count: number }>;
  };
}

export default function ReportsPage() {
  const [stats, setStats] = useState<ReportStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const exportPDF = () => {
    if (!stats) {
      toast.error('No report data available to export');
      return;
    }

    const dateStamp = new Date().toISOString().slice(0, 10);
    const doc = new jsPDF();

    doc.setFontSize(20);
    doc.text('ConstructFlow System Report', 14, 22);

    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 30);

    const rows: string[][] = [
      ['Inventory', 'Total Items', String(stats.inventory.total)],
      ['Inventory', 'Low Stock', String(stats.inventory.lowStock)],
      ['Inventory', 'Out of Stock', String(stats.inventory.outOfStock)],
      ['Inventory', 'Total Value', formatCurrency(stats.inventory.totalValue)],
      ['Equipment', 'Total Equipment', String(stats.equipment.total)],
      ['Equipment', 'Operational', String(stats.equipment.operational)],
      ['Equipment', 'Maintenance Due', String(stats.equipment.maintenance)],
      ['Equipment', 'In Repair', String(stats.equipment.repair)],
      ['Users', 'Total Users', String(stats.users.total)],
      ['Users', 'Active Users', String(stats.users.active)],
      ['Users', 'Inactive Users', String(stats.users.total - stats.users.active)],
      ['Purchases', 'Orders This Month', String(stats.purchases.total)],
      ['Purchases', 'Pending Orders', String(stats.purchases.total)],
    ];

    autoTable(doc, {
      startY: 40,
      head: [['Section', 'Metric', 'Value']],
      body: rows,
      theme: 'grid',
      headStyles: { fillColor: [249, 115, 22] }, // Using a nice orange shade for the header
    });

    doc.save(`reports-${dateStamp}.pdf`);
    toast.success('Report exported as PDF');
  };

  useEffect(() => {
    const fetchReports = async () => {
      setIsLoading(true);
      try {
        const res = await fetch('/api/dashboard');
        const data = await res.json();
        if (res.ok) {
          setStats({
            inventory: {
              total: data.inventory?.total || 0,
              lowStock: data.inventory?.lowStock || 0,
              outOfStock: data.inventory?.outOfStock || 0,
              totalValue: data.inventory?.totalValue || 0,
              byCategory: [],
            },
            equipment: {
              total: data.equipment?.total || 0,
              operational: data.equipment?.operational || 0,
              maintenance: data.equipment?.maintenanceDue || 0,
              repair: data.equipment?.repair || 0,
              retired: 0,
            },
            users: {
              total: data.users?.total || 0,
              active: data.users?.active || 0,
              byRole: [],
            },
            purchases: {
              total: data.purchases?.thisMonth || 0,
              totalSpent: 0,
              byStatus: [],
            },
          });
        } else {
          toast.error('Failed to load report data');
        }
      } catch {
        toast.error('Failed to load report data');
      } finally {
        setIsLoading(false);
      }
    };

    fetchReports();
  }, []);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Reports" description="System analytics and reports" />
        <div className="flex items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Reports" description="System analytics and reports">
        <Button variant="outline" onClick={exportPDF} disabled={!stats}>
          <FileDown className="mr-2 h-4 w-4" />
          Export PDF
        </Button>
      </PageHeader>

      {/* Inventory Overview */}
      <div>
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Package className="h-5 w-5" />
          Inventory Overview
        </h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Items</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.inventory.total || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Low Stock</CardTitle>
              <AlertTriangle className="h-4 w-4 text-yellow-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{stats?.inventory.lowStock || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Out of Stock</CardTitle>
              <AlertTriangle className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{stats?.inventory.outOfStock || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Value</CardTitle>
              <Banknote className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(stats?.inventory.totalValue || 0)}</div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Equipment Overview */}
      <div>
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Wrench className="h-5 w-5" />
          Equipment Overview
        </h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Equipment</CardTitle>
              <Wrench className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.equipment.total || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Operational</CardTitle>
              <TrendingUp className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats?.equipment.operational || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Maintenance Due</CardTitle>
              <Wrench className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats?.equipment.maintenance || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">In Repair</CardTitle>
              <AlertTriangle className="h-4 w-4 text-orange-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-600">{stats?.equipment.repair || 0}</div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Users & Orders */}
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Users className="h-5 w-5" />
            User Summary
          </h2>
          <Card>
            <CardContent className="pt-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Total Users</span>
                  <span className="font-semibold">{stats?.users.total || 0}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Active Users</span>
                  <Badge className="bg-green-100 text-green-800">{stats?.users.active || 0}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Inactive Users</span>
                  <Badge className="bg-gray-100 text-gray-800">
                    {(stats?.users.total || 0) - (stats?.users.active || 0)}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            Purchase Summary
          </h2>
          <Card>
            <CardContent className="pt-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Orders This Month</span>
                  <span className="font-semibold">{stats?.purchases.total || 0}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Pending Orders</span>
                  <Badge className="bg-yellow-100 text-yellow-800">
                    {stats?.purchases.total || 0}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
