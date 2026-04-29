'use client';

import { useEffect, useState } from 'react';
import { MoreHorizontal, RotateCcw, HandHelping, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { DataTable } from '@/components/ui/data-table';
import { PageHeader } from '@/components/dashboard/page-header';
import { formatDate, formatDateTime, getStatusColor } from '@/lib/utils';
import toast from 'react-hot-toast';

interface BorrowingData {
  _id: string;
  assetType: 'inventory' | 'equipment';
  inventoryItemId?: {
    _id: string;
    name: string;
    sku?: string;
    unit?: string;
    quantityAvailable: number;
  };
  equipmentId?: {
    _id: string;
    name: string;
    serialNumber?: string;
    manufacturer?: string;
    status: string;
  };
  borrowerName: string;
  borrowerRollId: string;
  quantity?: number;
  status: string;
  borrowedAt: string;
  dueAt?: string;
  returnedAt?: string;
  notes?: string;
}

export default function BorrowingsPage() {
  const [borrowings, setBorrowings] = useState<BorrowingData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedAssetType, setSelectedAssetType] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [returnRecord, setReturnRecord] = useState<BorrowingData | null>(null);
  const [returnNotes, setReturnNotes] = useState('');
  const [isReturning, setIsReturning] = useState(false);

  // Add Borrowing State
  const [isAdding, setIsAdding] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [inventory, setInventory] = useState<any[]>([]);
  const [equipment, setEquipment] = useState<any[]>([]);

  const [formData, setFormData] = useState({
    assetType: 'inventory' as 'inventory' | 'equipment',
    inventoryItemId: '',
    equipmentId: '',
    borrowerName: '',
    borrowerRollId: '',
    quantity: 1,
    dueAt: '',
    notes: '',
  });

  const fetchBorrowings = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pageSize.toString(),
      });

      if (search) params.append('search', search);
      if (selectedStatus !== 'all') params.append('status', selectedStatus);
      if (selectedAssetType !== 'all') params.append('assetType', selectedAssetType);

      const res = await fetch(`/api/borrowings?${params}`);
      const data = await res.json();

      if (res.ok) {
        setBorrowings(data.data || []);
        setTotalPages(data.totalPages || 1);
      } else {
        toast.error(data.error || 'Failed to fetch borrowings');
      }
    } catch {
      toast.error('Failed to fetch borrowings');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchFormOptions = async () => {
    try {
      const [iRes, eRes] = await Promise.all([
        fetch('/api/inventory?limit=100'),
        fetch('/api/equipment?limit=100'),
      ]);

      const [iData, eData] = await Promise.all([
        iRes.json(),
        eRes.json(),
      ]);

      setInventory(iData.data || []);
      setEquipment(eData.data?.filter((e: any) => e.status === 'operational') || []);
    } catch (error) {
      console.error('Failed to fetch options', error);
    }
  };

  useEffect(() => {
    const debounce = setTimeout(() => {
      void fetchBorrowings();
    }, 300);
    return () => clearTimeout(debounce);
  }, [search, selectedStatus, selectedAssetType, page, pageSize]);

  const handleReturn = async () => {
    if (!returnRecord) return;

    setIsReturning(true);
    try {
      const res = await fetch(`/api/borrowings/${returnRecord._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'return',
          notes: returnNotes || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        toast.success('Borrowed asset returned successfully');
        setReturnRecord(null);
        setReturnNotes('');
        void fetchBorrowings();
      } else {
        toast.error(data.error || 'Failed to return asset');
      }
    } catch {
      toast.error('Failed to return asset');
    } finally {
      setIsReturning(false);
    }
  };

  const handleAddBorrowing = async () => {
    if (!formData.borrowerName || !formData.borrowerRollId || (formData.assetType === 'inventory' ? !formData.inventoryItemId : !formData.equipmentId)) {
      toast.error('Please fill in all required fields');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/borrowings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (res.ok) {
        toast.success('Borrowing recorded successfully');
        setIsAdding(false);
        setFormData({
          assetType: 'inventory',
          inventoryItemId: '',
          equipmentId: '',
          borrowerName: '',
          borrowerRollId: '',
          quantity: 1,
          dueAt: '',
          notes: '',
        });
        void fetchBorrowings();
      } else {
        toast.error(data.error || 'Failed to record borrowing');
      }
    } catch {
      toast.error('Failed to record borrowing');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getAssetLabel = (record: BorrowingData) => {
    if (record.assetType === 'inventory') {
      return record.inventoryItemId
        ? `${record.inventoryItemId.name} (${record.inventoryItemId.sku || 'No SKU'})`
        : 'Inventory item';
    }

    return record.equipmentId
      ? `${record.equipmentId.name}${record.equipmentId.serialNumber ? ` (${record.equipmentId.serialNumber})` : ''}`
      : 'Equipment';
  };

  const selectedInventoryItem = inventory.find(i => i._id === formData.inventoryItemId);

  const columns = [
    {
      key: 'assetType',
      header: 'Asset Type',
      render: (record: BorrowingData) => (
        <Badge variant="outline">{record.assetType}</Badge>
      ),
    },
    {
      key: 'asset',
      header: 'Asset',
      render: (record: BorrowingData) => (
        <div>
          <div className="font-medium">{getAssetLabel(record)}</div>
          {record.assetType === 'inventory' && record.quantity ? (
            <div className="text-xs text-muted-foreground">
              Qty: {record.quantity} {record.inventoryItemId?.unit || ''}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'borrowerName',
      header: 'Borrower',
      render: (record: BorrowingData) => (
        <div>
          <div className="font-medium">{record.borrowerName}</div>
          <div className="text-xs text-muted-foreground">ID: {record.borrowerRollId}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (record: BorrowingData) => (
        <Badge className={getStatusColor(record.status)}>
          {record.status}
        </Badge>
      ),
    },
    {
      key: 'borrowedAt',
      header: 'Borrowed',
      render: (record: BorrowingData) => formatDate(record.borrowedAt),
    },
    {
      key: 'dueAt',
      header: 'Due',
      render: (record: BorrowingData) => (record.dueAt ? formatDate(record.dueAt) : '-'),
    },
    {
      key: 'returnedAt',
      header: 'Returned',
      render: (record: BorrowingData) =>
        record.returnedAt ? formatDateTime(record.returnedAt) : '-',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Borrowings"
        description="Track borrowed materials and equipment"
        actions={
          <Button onClick={() => {
            void fetchFormOptions();
            setIsAdding(true);
          }}>
            <Plus className="mr-2 h-4 w-4" />
            New Borrowing
          </Button>
        }
      />

      <div className="flex flex-wrap gap-4">
        <Select
          value={selectedStatus}
          onValueChange={(value) => {
            setSelectedStatus(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="borrowed">Borrowed</SelectItem>
            <SelectItem value="overdue">Overdue</SelectItem>
            <SelectItem value="returned">Returned</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={selectedAssetType}
          onValueChange={(value) => {
            setSelectedAssetType(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="All Assets" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Assets</SelectItem>
            <SelectItem value="inventory">Inventory</SelectItem>
            <SelectItem value="equipment">Equipment</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <DataTable
        data={borrowings}
        columns={columns}
        searchPlaceholder="Search assets or borrowers..."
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
        emptyMessage="No borrowings found"
        actions={(record) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {record.status !== 'returned' ? (
                <DropdownMenuItem onClick={() => setReturnRecord(record)}>
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Mark Returned
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem disabled>
                  <HandHelping className="mr-2 h-4 w-4" />
                  Already Returned
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />

      {/* Add Borrowing Dialog */}
      <Dialog open={isAdding} onOpenChange={setIsAdding}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Record New Borrowing</DialogTitle>
            <DialogDescription>
              Assign an asset to an individual and set a return date.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Asset Type</Label>
              <Select
                value={formData.assetType}
                onValueChange={(value: any) => setFormData({ ...formData, assetType: value, inventoryItemId: '', equipmentId: '' })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="inventory">Inventory (Stock)</SelectItem>
                  <SelectItem value="equipment">Equipment (Serialized)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {formData.assetType === 'inventory' ? (
              <>
                <div className="grid gap-2">
                  <Label>Inventory Item</Label>
                  <Select
                    value={formData.inventoryItemId}
                    onValueChange={(value) => setFormData({ ...formData, inventoryItemId: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select an item" />
                    </SelectTrigger>
                    <SelectContent>
                      {inventory.map((item) => (
                        <SelectItem key={item._id} value={item._id} disabled={item.quantityAvailable === 0}>
                          {item.name} ({item.quantityAvailable} available)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {selectedInventoryItem && (
                    <p className="text-xs text-muted-foreground">
                      Current Availability: {selectedInventoryItem.quantityAvailable} {selectedInventoryItem.unit}
                    </p>
                  )}
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="quantity">Quantity</Label>
                  <Input
                    id="quantity"
                    type="number"
                    min={1}
                    max={selectedInventoryItem?.quantityAvailable}
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) })}
                  />
                </div>
              </>
            ) : (
              <div className="grid gap-2">
                <Label>Equipment</Label>
                <Select
                  value={formData.equipmentId}
                  onValueChange={(value) => setFormData({ ...formData, equipmentId: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select operational equipment" />
                  </SelectTrigger>
                  <SelectContent>
                    {equipment.map((e) => (
                      <SelectItem key={e._id} value={e._id}>
                        {e.name} {e.serialNumber ? `(${e.serialNumber})` : ''}
                      </SelectItem>
                    ))}
                    {equipment.length === 0 && (
                      <SelectItem value="none" disabled>No operational equipment available</SelectItem>
                    )}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Total Operational Items Available: {equipment.length}
                </p>
              </div>
            )}

            <div className="grid gap-2">
              <Label htmlFor="borrowerName">Borrower Name</Label>
              <Input
                id="borrowerName"
                value={formData.borrowerName}
                onChange={(e) => setFormData({ ...formData, borrowerName: e.target.value })}
                placeholder="Full name of the person"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="borrowerRollId">Borrower ID / Roll Number</Label>
              <Input
                id="borrowerRollId"
                value={formData.borrowerRollId}
                onChange={(e) => setFormData({ ...formData, borrowerRollId: e.target.value })}
                placeholder="ID or Roll Number"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="dueAt">Return Due Date</Label>
              <Input
                id="dueAt"
                type="date"
                value={formData.dueAt}
                onChange={(e) => setFormData({ ...formData, dueAt: e.target.value })}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Details about the borrowing..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAdding(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleAddBorrowing} disabled={isSubmitting}>
              {isSubmitting ? 'Recording...' : 'Create Borrowing'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!returnRecord} onOpenChange={(open) => !open && setReturnRecord(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Return Borrowed Asset</DialogTitle>
            <DialogDescription>
              Mark {returnRecord ? getAssetLabel(returnRecord) : 'this asset'} as returned.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="returnNotes">Return Notes</Label>
            <Textarea
              id="returnNotes"
              value={returnNotes}
              onChange={(e) => setReturnNotes(e.target.value)}
              placeholder="Optional notes about the return"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setReturnRecord(null);
                setReturnNotes('');
              }}
              disabled={isReturning}
            >
              Cancel
            </Button>
            <Button onClick={handleReturn} disabled={isReturning}>
              {isReturning ? 'Processing...' : 'Confirm Return'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}


