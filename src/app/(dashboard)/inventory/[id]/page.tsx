'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Pencil,
  Package,
  MapPin,
  Calendar,
  Banknote,
  ArrowUpDown,
  Plus,
  Minus,
  HandHelping,
  RotateCcw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PageHeader } from '@/components/dashboard/page-header';
import { formatCurrency, formatDate, getStatusColor } from '@/lib/utils';
import toast from 'react-hot-toast';

interface InventoryItem {
  _id: string;
  name: string;
  sku: string;
  description?: string;
  categoryId?: {
    _id: string;
    name: string;
    colorHex: string;
  };
  quantityAvailable: number;
  quantityTotal: number;
  minimumQuantity: number;
  unit: string;
  location?: string;
  status: string;
  unitCost?: number;
  suppliers?: string[];
  purchaseDate?: string;
  warrantyExpiry?: string;
  createdBy?: {
    firstName: string;
    lastName: string;
    email: string;
  };
  createdAt: string;
  updatedAt: string;
}

interface Transaction {
  _id: string;
  type: string;
  quantity: number;
  previousQuantity: number;
  newQuantity: number;
  notes?: string;
  performedBy?: {
    firstName: string;
    lastName: string;
  };
  transactionDate: string;
}

interface BorrowerOption {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
}

interface BorrowRecord {
  _id: string;
  quantity?: number;
  status: string;
  borrowedAt: string;
  dueAt?: string;
  notes?: string;
  borrowerName: string;
  borrowerRollId: string;
}

export default function InventoryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [item, setItem] = useState<InventoryItem | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [adjustDialogOpen, setAdjustDialogOpen] = useState(false);
  const [adjustType, setAdjustType] = useState<string>('in');
  const [adjustQty, setAdjustQty] = useState<number>(0);
  const [adjustNotes, setAdjustNotes] = useState('');
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [borrowDialogOpen, setBorrowDialogOpen] = useState(false);
  const [returnDialogOpen, setReturnDialogOpen] = useState(false);
  const [borrowers, setBorrowers] = useState<BorrowerOption[]>([]);
  const [activeBorrowings, setActiveBorrowings] = useState<BorrowRecord[]>([]);
  const [borrowerName, setBorrowerName] = useState('');
  const [borrowerRollId, setBorrowerRollId] = useState('');
  const [borrowQty, setBorrowQty] = useState<number>(1);
  const [borrowDueDate, setBorrowDueDate] = useState('');
  const [borrowNotes, setBorrowNotes] = useState('');
  const [returnRecordId, setReturnRecordId] = useState('');
  const [returnNotes, setReturnNotes] = useState('');
  const [isBorrowSubmitting, setIsBorrowSubmitting] = useState(false);
  const [isReturnSubmitting, setIsReturnSubmitting] = useState(false);

  const fetchItem = async () => {
    try {
      const res = await fetch(`/api/inventory/${resolvedParams.id}`);
      const data = await res.json();

      if (res.ok) {
        setItem(data);
      } else {
        toast.error(data.error || 'Failed to fetch item');
        router.push('/inventory');
      }
    } catch {
      toast.error('Failed to fetch item');
      router.push('/inventory');
    }
  };

  const fetchTransactions = async () => {
    try {
      const res = await fetch(`/api/inventory/${resolvedParams.id}/transactions?limit=10`);
      const data = await res.json();

      if (res.ok) {
        setTransactions(data.data);
      }
    } catch {
      // Silently fail
    }
  };

  const fetchBorrowers = async () => {
    try {
      const res = await fetch('/api/users?borrowers=true&limit=1000');
      const data = await res.json();

      if (res.ok) {
        setBorrowers(data.data || []);
      }
    } catch {
      // Silently fail
    }
  };

  const fetchActiveBorrowings = async () => {
    try {
      const params = new URLSearchParams({
        inventoryItemId: resolvedParams.id,
        status: 'borrowed',
        limit: '10',
      });

      const [borrowedRes, overdueRes] = await Promise.all([
        fetch(`/api/borrowings?${params}`),
        fetch(`/api/borrowings?inventoryItemId=${resolvedParams.id}&status=overdue&limit=10`),
      ]);

      const [borrowedData, overdueData] = await Promise.all([
        borrowedRes.json(),
        overdueRes.json(),
      ]);

      if (borrowedRes.ok && overdueRes.ok) {
        setActiveBorrowings([...(borrowedData.data || []), ...(overdueData.data || [])]);
      }
    } catch {
      // Silently fail
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      await Promise.all([fetchItem(), fetchTransactions(), fetchBorrowers(), fetchActiveBorrowings()]);
      setIsLoading(false);
    };
    loadData();
  }, [resolvedParams.id]);

  const handleStockAdjustment = async () => {
    if (adjustQty <= 0) {
      toast.error('Quantity must be greater than 0');
      return;
    }

    setIsAdjusting(true);
    try {
      const res = await fetch(`/api/inventory/${resolvedParams.id}/transactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: adjustType,
          quantity: adjustQty,
          notes: adjustNotes,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        toast.success('Stock adjusted successfully');
        setAdjustDialogOpen(false);
        setAdjustQty(0);
        setAdjustNotes('');
        fetchItem();
        fetchTransactions();
      } else {
        toast.error(data.error || 'Failed to adjust stock');
      }
    } catch {
      toast.error('Failed to adjust stock');
    } finally {
      setIsAdjusting(false);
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

  const getTransactionIcon = (type: string) => {
    switch (type) {
      case 'in':
        return <Plus className="h-4 w-4 text-green-500" />;
      case 'out':
        return <Minus className="h-4 w-4 text-red-500" />;
      default:
        return <ArrowUpDown className="h-4 w-4 text-blue-500" />;
    }
  };

  const handleBorrowSubmit = async () => {
    if (!borrowerName || !borrowerRollId) {
      toast.error('Borrower name and ID are required');
      return;
    }

    if (borrowQty < 1) {
      toast.error('Borrow quantity must be at least 1');
      return;
    }

    setIsBorrowSubmitting(true);
    try {
      const res = await fetch('/api/borrowings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetType: 'inventory',
          inventoryItemId: resolvedParams.id,
          borrowerName,
          borrowerRollId,
          quantity: borrowQty,
          dueAt: borrowDueDate || undefined,
          notes: borrowNotes || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        toast.success('Item borrowed successfully');
        setBorrowDialogOpen(false);
        setBorrowerName('');
        setBorrowerRollId('');
        setBorrowQty(1);
        setBorrowDueDate('');
        setBorrowNotes('');
        await Promise.all([fetchItem(), fetchTransactions(), fetchActiveBorrowings()]);
      } else {
        toast.error(data.error || 'Failed to create borrowing');
      }
    } catch {
      toast.error('Failed to create borrowing');
    } finally {
      setIsBorrowSubmitting(false);
    }
  };

  const handleReturnSubmit = async () => {
    if (!returnRecordId) {
      toast.error('Select a borrowing to return');
      return;
    }

    setIsReturnSubmitting(true);
    try {
      const res = await fetch(`/api/borrowings/${returnRecordId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'return',
          notes: returnNotes || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        toast.success('Borrowed item returned successfully');
        setReturnDialogOpen(false);
        setReturnRecordId('');
        setReturnNotes('');
        await Promise.all([fetchItem(), fetchTransactions(), fetchActiveBorrowings()]);
      } else {
        toast.error(data.error || 'Failed to return borrowing');
      }
    } catch {
      toast.error('Failed to return borrowing');
    } finally {
      setIsReturnSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!item) {
    return null;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={item.name}
        description={`SKU: ${item.sku}`}
      >
        <div className="flex gap-2">
          <Link href="/inventory">
            <Button variant="outline">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Button>
          </Link>
          <Link href={`/inventory/${item._id}/edit`}>
            <Button variant="outline">
              <Pencil className="mr-2 h-4 w-4" />
              Edit
            </Button>
          </Link>
          <Button onClick={() => setAdjustDialogOpen(true)}>
            <ArrowUpDown className="mr-2 h-4 w-4" />
            Adjust Stock
          </Button>
          <Button onClick={() => setBorrowDialogOpen(true)}>
            <HandHelping className="mr-2 h-4 w-4" />
            Borrow
          </Button>
          <Button
            variant="outline"
            onClick={() => setReturnDialogOpen(true)}
            disabled={activeBorrowings.length === 0}
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Return
          </Button>
        </div>
      </PageHeader>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Basic Info Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              Item Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">Status</p>
              {getStatusBadge(item.status)}
            </div>
            {item.categoryId && (
              <div>
                <p className="text-sm text-muted-foreground">Category</p>
                <Badge
                  variant="outline"
                  style={{
                    borderColor: item.categoryId.colorHex,
                    color: item.categoryId.colorHex,
                  }}
                >
                  {item.categoryId.name}
                </Badge>
              </div>
            )}
            {item.description && (
              <div>
                <p className="text-sm text-muted-foreground">Description</p>
                <p className="text-sm">{item.description}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Stock Info Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ArrowUpDown className="h-5 w-5" />
              Stock Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Available</p>
                <p className="text-2xl font-bold">{item.quantityAvailable}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total</p>
                <p className="text-2xl font-bold">{item.quantityTotal}</p>
              </div>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Unit</p>
              <p className="font-medium">{item.unit}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Minimum Quantity</p>
              <p className="font-medium">{item.minimumQuantity}</p>
            </div>
            {item.quantityAvailable <= item.minimumQuantity && (
              <div className="rounded-lg bg-yellow-50 p-3 text-sm text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-200">
                Stock is at or below minimum level
              </div>
            )}
          </CardContent>
        </Card>

        {/* Location & Cost Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              Location & Cost
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">Location</p>
              <p className="font-medium">{item.location || 'Not specified'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Unit Cost</p>
              <p className="font-medium">
                {item.unitCost ? formatCurrency(item.unitCost) : 'Not specified'}
              </p>
            </div>
            {item.unitCost && (
              <div>
                <p className="text-sm text-muted-foreground">Total Value</p>
                <p className="font-medium">
                  {formatCurrency(item.unitCost * item.quantityAvailable)}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Dates Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Dates
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {item.purchaseDate && (
              <div>
                <p className="text-sm text-muted-foreground">Purchase Date</p>
                <p className="font-medium">{formatDate(item.purchaseDate)}</p>
              </div>
            )}
            {item.warrantyExpiry && (
              <div>
                <p className="text-sm text-muted-foreground">Warranty Expiry</p>
                <p className="font-medium">{formatDate(item.warrantyExpiry)}</p>
              </div>
            )}
            <div>
              <p className="text-sm text-muted-foreground">Created</p>
              <p className="font-medium">{formatDate(item.createdAt)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Last Updated</p>
              <p className="font-medium">{formatDate(item.updatedAt)}</p>
            </div>
          </CardContent>
        </Card>

        {/* Suppliers Card */}
        {item.suppliers && item.suppliers.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Banknote className="h-5 w-5" />
                Suppliers
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-1">
                {item.suppliers.map((supplier, index) => (
                  <li key={index} className="text-sm">
                    {supplier}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {/* Transaction History Card */}
        <Card className="md:col-span-2 lg:col-span-3">
          <CardHeader>
            <CardTitle>Recent Transactions</CardTitle>
          </CardHeader>
          <CardContent>
            {transactions.length === 0 ? (
              <p className="text-muted-foreground">No transactions yet</p>
            ) : (
              <div className="space-y-4">
                {transactions.map((tx) => (
                  <div
                    key={tx._id}
                    className="flex items-center justify-between border-b pb-4 last:border-0 last:pb-0"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                        {getTransactionIcon(tx.type)}
                      </div>
                      <div>
                        <p className="font-medium capitalize">
                          {tx.type.replace('_', ' ')}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {tx.performedBy
                            ? `${tx.performedBy.firstName} ${tx.performedBy.lastName}`
                            : 'System'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-medium">
                        {tx.previousQuantity} → {tx.newQuantity}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {formatDate(tx.transactionDate)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="md:col-span-2 lg:col-span-3">
          <CardHeader>
            <CardTitle>Active Borrowings</CardTitle>
          </CardHeader>
          <CardContent>
            {activeBorrowings.length === 0 ? (
              <p className="text-muted-foreground">No active borrowings for this item</p>
            ) : (
              <div className="space-y-4">
                {activeBorrowings.map((record) => (
                  <div
                    key={record._id}
                    className="flex items-center justify-between border-b pb-4 last:border-0 last:pb-0"
                  >
                    <div>
                      <p className="font-medium">
                        {record.borrowerName} ({record.borrowerRollId})
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Qty: {record.quantity || 0}
                        {record.dueAt ? ` • Due ${formatDate(record.dueAt)}` : ''}
                      </p>
                    </div>
                    <Badge className={getStatusColor(record.status)}>{record.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Stock Adjustment Dialog */}
      <Dialog open={adjustDialogOpen} onOpenChange={setAdjustDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adjust Stock</DialogTitle>
            <DialogDescription>
              Current available quantity: {item.quantityAvailable} {item.unit}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Transaction Type</Label>
              <Select value={adjustType} onValueChange={setAdjustType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="in">Stock In</SelectItem>
                  <SelectItem value="out">Stock Out</SelectItem>
                  <SelectItem value="adjustment">Adjustment</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Quantity</Label>
              <Input
                type="number"
                value={adjustQty}
                onChange={(e) => setAdjustQty(parseInt(e.target.value) || 0)}
                min={1}
              />
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                value={adjustNotes}
                onChange={(e) => setAdjustNotes(e.target.value)}
                placeholder="Reason for adjustment..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setAdjustDialogOpen(false)}
              disabled={isAdjusting}
            >
              Cancel
            </Button>
            <Button onClick={handleStockAdjustment} disabled={isAdjusting}>
              {isAdjusting ? 'Processing...' : 'Confirm Adjustment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={borrowDialogOpen} onOpenChange={setBorrowDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Borrow Item</DialogTitle>
            <DialogDescription>
              Borrow available stock from {item.name}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Borrower Name</Label>
              <Input
                value={borrowerName}
                onChange={(e) => setBorrowerName(e.target.value)}
                placeholder="Enter person's name"
              />
            </div>
            <div className="space-y-2">
              <Label>Borrower ID / Roll Number</Label>
              <Input
                value={borrowerRollId}
                onChange={(e) => setBorrowerRollId(e.target.value)}
                placeholder="Enter ID or Roll No"
              />
            </div>
            <div className="space-y-2">
              <Label>Quantity</Label>
              <Input
                type="number"
                min={1}
                max={item.quantityAvailable}
                value={borrowQty}
                onChange={(e) => setBorrowQty(parseInt(e.target.value, 10) || 0)}
              />
            </div>
            <div className="space-y-2">
              <Label>Due Date</Label>
              <Input
                type="date"
                value={borrowDueDate}
                onChange={(e) => setBorrowDueDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                value={borrowNotes}
                onChange={(e) => setBorrowNotes(e.target.value)}
                placeholder="Optional notes"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setBorrowDialogOpen(false)}
              disabled={isBorrowSubmitting}
            >
              Cancel
            </Button>
            <Button onClick={handleBorrowSubmit} disabled={isBorrowSubmitting}>
              {isBorrowSubmitting ? 'Borrowing...' : 'Confirm Borrow'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={returnDialogOpen} onOpenChange={setReturnDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Return Borrowed Item</DialogTitle>
            <DialogDescription>
              Select an active borrowing for {item.name} to return.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Borrowing Record</Label>
              <Select value={returnRecordId} onValueChange={setReturnRecordId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select active borrowing" />
                </SelectTrigger>
                <SelectContent>
                  {activeBorrowings.map((record) => (
                    <SelectItem key={record._id} value={record._id}>
                      {record.borrowerName} • Qty {record.quantity || 0}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Return Notes</Label>
              <Textarea
                value={returnNotes}
                onChange={(e) => setReturnNotes(e.target.value)}
                placeholder="Optional notes"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setReturnDialogOpen(false)}
              disabled={isReturnSubmitting}
            >
              Cancel
            </Button>
            <Button onClick={handleReturnSubmit} disabled={isReturnSubmitting}>
              {isReturnSubmitting ? 'Returning...' : 'Confirm Return'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
