'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Plus,
  MoreHorizontal,
  Eye,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Icon } from '@iconify/react';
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
import { formatCurrency, formatDate, getStatusColor } from '@/lib/utils';
import toast from 'react-hot-toast';

interface Equipment {
  _id: string;
  name: string;
  serialNumber?: string;
  categoryId?: {
    _id: string;
    name: string;
    colorHex: string;
  };
  manufacturer?: string;
  modelName?: string;
  location?: string;
  status: string;
  purchaseCost?: number;
  createdAt: string;
}

interface Category {
  _id: string;
  name: string;
}

export default function EquipmentPage() {
  const router = useRouter();
  const [items, setItems] = useState<Equipment[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [deleteItem, setDeleteItem] = useState<Equipment | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchItems = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pageSize.toString(),
      });

      if (search) params.append('search', search);
      if (selectedCategory && selectedCategory !== 'all') params.append('category', selectedCategory);
      if (selectedStatus && selectedStatus !== 'all') params.append('status', selectedStatus);

      const res = await fetch(`/api/equipment?${params}`);
      const data = await res.json();

      if (res.ok) {
        setItems(data.data);
        setTotalPages(data.totalPages);
      } else {
        toast.error(data.error || 'Failed to fetch equipment');
      }
    } catch {
      toast.error('Failed to fetch equipment');
    } finally {
      setIsLoading(false);
    }
  };

  const handleStatusUpdate = async (id: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/equipment/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });

      if (res.ok) {
        toast.success(`Status updated to ${newStatus}`);
        fetchItems();
      } else {
        const data = await res.json();
        toast.error(data.error || 'Failed to update status');
      }
    } catch {
      toast.error('Failed to update status');
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch('/api/categories?type=equipment');
      const data = await res.json();
      if (res.ok) {
        setCategories(data);
      }
    } catch {
      // Silently fail
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    const debounce = setTimeout(() => {
      fetchItems();
    }, 300);
    return () => clearTimeout(debounce);
  }, [search, selectedCategory, selectedStatus, page, pageSize]);

  const handleDelete = async () => {
    if (!deleteItem) return;

    setIsDeleting(true);
    try {
      const res = await fetch(`/api/equipment/${deleteItem._id}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        toast.success('Equipment deleted successfully');
        setDeleteItem(null);
        fetchItems();
      } else {
        const data = await res.json();
        toast.error(data.error || 'Failed to delete equipment');
      }
    } catch {
      toast.error('Failed to delete equipment');
    } finally {
      setIsDeleting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const colors = getStatusColor(status);
    return (
      <Badge className={colors}>
        {status.replace('_', ' ')}
      </Badge>
    );
  };

  const columns = [
    {
      key: 'name',
      header: 'Equipment',
      render: (item: Equipment) => (
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Icon icon="mdi:bulldozer" className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="font-medium">{item.name}</p>
            {item.serialNumber && (
              <p className="text-sm text-muted-foreground">{item.serialNumber}</p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (item: Equipment) =>
        item.categoryId ? (
          <Badge
            variant="outline"
            style={{
              borderColor: item.categoryId.colorHex,
              color: item.categoryId.colorHex,
            }}
          >
            {item.categoryId.name}
          </Badge>
        ) : (
          <span className="text-muted-foreground">-</span>
        ),
    },
    {
      key: 'modelName',
      header: 'Manufacturer/Model',
      render: (item: Equipment) => (
        <div>
          <p>{item.manufacturer || '-'}</p>
          {item.modelName && (
            <p className="text-sm text-muted-foreground">{item.modelName}</p>
          )}
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      render: (item: Equipment) => item.location || '-',
    },
    {
      key: 'status',
      header: 'Status',
      render: (item: Equipment) => getStatusBadge(item.status),
    },
    {
      key: 'purchaseCost',
      header: 'Cost',
      render: (item: Equipment) =>
        item.purchaseCost ? formatCurrency(item.purchaseCost) : '-',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Equipment"
        description="Manage your equipment and assets"
      >
        <Link href="/equipment/add">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Add Equipment
          </Button>
        </Link>
      </PageHeader>

      {/* Filters */}
      <div className="flex flex-wrap gap-4">
        <Select
          value={selectedCategory}
          onValueChange={(value) => {
            setSelectedCategory(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((cat) => (
              <SelectItem key={cat._id} value={cat._id}>
                {cat.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={selectedStatus}
          onValueChange={(value) => {
            setSelectedStatus(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="operational">Operational</SelectItem>
            <SelectItem value="borrowed">Borrowed</SelectItem>
            <SelectItem value="maintenance">Maintenance</SelectItem>
            <SelectItem value="repair">Repair</SelectItem>
            <SelectItem value="retired">Retired</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Data Table */}
      <DataTable
        data={items}
        columns={columns}
        searchPlaceholder="Search equipment..."
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        pageSize={pageSize}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        isLoading={isLoading}
        emptyMessage="No equipment found"
        actions={(item) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => router.push(`/equipment/${item._id}`)}
              >
                <Eye className="mr-2 h-4 w-4" />
                View Details
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => router.push(`/equipment/${item._id}/edit`)}
              >
                <Pencil className="mr-2 h-4 w-4" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => router.push(`/equipment/${item._id}`)}
              >
                <Icon icon="mdi:wrench" className="mr-2 h-4 w-4" />
                Maintenance History
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => handleStatusUpdate(item._id, 'operational')}>
                <span className="h-2 w-2 rounded-full bg-green-500 mr-2" />
                Set Operational
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleStatusUpdate(item._id, 'maintenance')}>
                <span className="h-2 w-2 rounded-full bg-blue-500 mr-2" />
                Set Maintenance
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleStatusUpdate(item._id, 'repair')}>
                <span className="h-2 w-2 rounded-full bg-orange-500 mr-2" />
                Set Under Repair
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleStatusUpdate(item._id, 'retired')}>
                <span className="h-2 w-2 rounded-full bg-red-500 mr-2" />
                Set Retired
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setDeleteItem(item)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteItem} onOpenChange={() => setDeleteItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Equipment</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &quot;{deleteItem?.name}&quot;? This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteItem(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isDeleting}
            >
              {isDeleting ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
