'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Plus,
  MoreHorizontal,
  Eye,
  Trash2,
  ShoppingCart,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DataTable } from '@/components/ui/data-table';
import { PageHeader } from '@/components/dashboard/page-header';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatDate, formatCurrency, getStatusColor } from '@/lib/utils';
import toast from 'react-hot-toast';

interface PurchaseOrderData {
  _id: string;
  poNumber: string;
  supplierName: string;
  supplierContact?: string;
  items: Array<{
    itemName: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }>;
  status: string;
  totalAmount: number;
  requestedBy: { firstName: string; lastName: string } | string;
  createdAt: string;
  expectedDelivery?: string;
}

export default function PurchaseOrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<PurchaseOrderData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [deleteOrder, setDeleteOrder] = useState<PurchaseOrderData | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchOrders = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pageSize.toString(),
      });
      if (search) params.append('search', search);
      if (selectedStatus && selectedStatus !== 'all') params.append('status', selectedStatus);

      const res = await fetch(`/api/purchases?${params}`);
      const data = await res.json();
      if (res.ok) {
        setOrders(data.data || []);
        setTotalPages(data.totalPages || 1);
      } else {
        toast.error(data.error || 'Failed to fetch purchase orders');
      }
    } catch {
      toast.error('Failed to fetch purchase orders');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const debounce = setTimeout(() => {
      fetchOrders();
    }, 300);
    return () => clearTimeout(debounce);
  }, [search, selectedStatus, page, pageSize]);

  const handleDelete = async () => {
    if (!deleteOrder) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/purchases/${deleteOrder._id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Purchase order deleted successfully');
        setDeleteOrder(null);
        fetchOrders();
      } else {
        const data = await res.json();
        toast.error(data.error || 'Failed to delete purchase order');
      }
    } catch {
      toast.error('Failed to delete purchase order');
    } finally {
      setIsDeleting(false);
    }
  };

  const columns = [
    {
      key: 'poNumber',
      header: 'PO Number',
      render: (order: PurchaseOrderData) => (
        <span className="font-mono font-medium">{order.poNumber}</span>
      ),
    },
    {
      key: 'supplierName',
      header: 'Supplier',
      render: (order: PurchaseOrderData) => order.supplierName,
    },
    {
      key: 'items',
      header: 'Items',
      render: (order: PurchaseOrderData) => (
        <span>{order.items?.length || 0} item(s)</span>
      ),
    },
    {
      key: 'totalAmount',
      header: 'Total',
      render: (order: PurchaseOrderData) => formatCurrency(order.totalAmount),
    },
    {
      key: 'status',
      header: 'Status',
      render: (order: PurchaseOrderData) => (
        <Badge className={getStatusColor(order.status)}>
          {order.status}
        </Badge>
      ),
    },
    {
      key: 'expectedDelivery',
      header: 'Expected Delivery',
      render: (order: PurchaseOrderData) =>
        order.expectedDelivery ? formatDate(order.expectedDelivery) : '-',
    },
    {
      key: 'createdAt',
      header: 'Created',
      render: (order: PurchaseOrderData) => formatDate(order.createdAt),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Purchase Orders" description="Manage purchase orders and procurement">
        <Link href="/purchases/add">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            New Order
          </Button>
        </Link>
      </PageHeader>

      {/* Filters */}
      <div className="flex flex-wrap gap-4">
        <Select
          value={selectedStatus}
          onValueChange={(value) => { setSelectedStatus(value); setPage(1); }}
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="submitted">Submitted</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="ordered">Ordered</SelectItem>
            <SelectItem value="received">Received</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <DataTable
        data={orders}
        columns={columns}
        searchPlaceholder="Search orders..."
        searchValue={search}
        onSearchChange={(value) => { setSearch(value); setPage(1); }}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        pageSize={pageSize}
        onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
        isLoading={isLoading}
        emptyMessage="No purchase orders found"
        actions={(order) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => router.push(`/purchases/${order._id}`)}>
                <Eye className="mr-2 h-4 w-4" />
                View Details
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setDeleteOrder(order)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />

      {/* Delete Dialog */}
      <Dialog open={!!deleteOrder} onOpenChange={() => setDeleteOrder(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Purchase Order</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &quot;{deleteOrder?.poNumber}&quot;? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOrder(null)} disabled={isDeleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
