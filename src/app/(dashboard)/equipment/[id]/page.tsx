'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Pencil,
  MapPin,
  Calendar,
  Banknote,
  Wrench,
  Plus,
  HandHelping,
  RotateCcw,
} from 'lucide-react';
import { Icon } from '@iconify/react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatCurrency, formatDate, getStatusColor } from '@/lib/utils';
import toast from 'react-hot-toast';

interface Equipment {
  _id: string;
  name: string;
  assetTag: string;
  serialNumber?: string;
  description?: string;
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
  purchaseDate?: string;
  warrantyExpiry?: string;
  lastMaintenance?: string;
  nextMaintenance?: string;
  createdBy?: {
    firstName: string;
    lastName: string;
    email: string;
  };
  createdAt: string;
  updatedAt: string;
}

interface MaintenanceRecord {
  _id: string;
  type: string;
  description: string;
  maintenanceDate: string;
  nextMaintenanceDate?: string;
  cost?: number;
  vendor?: string;
}

interface BorrowRecord {
  _id: string;
  status: string;
  borrowedAt: string;
  dueAt?: string;
  notes?: string;
  borrowerName: string;
  borrowerRollId: string;
}

export default function EquipmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [equipment, setEquipment] = useState<Equipment | null>(null);
  const [maintenance, setMaintenance] = useState<MaintenanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [maintenanceDialogOpen, setMaintenanceDialogOpen] = useState(false);
  const [maintenanceType, setMaintenanceType] = useState('preventive');
  const [maintenanceDesc, setMaintenanceDesc] = useState('');
  const [maintenanceDate, setMaintenanceDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [nextMaintenanceDate, setNextMaintenanceDate] = useState('');
  const [maintenanceCost, setMaintenanceCost] = useState<number | undefined>();
  const [maintenanceVendor, setMaintenanceVendor] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [borrowDialogOpen, setBorrowDialogOpen] = useState(false);
  const [returnDialogOpen, setReturnDialogOpen] = useState(false);
  const [activeBorrowings, setActiveBorrowings] = useState<BorrowRecord[]>([]);
  const [borrowerName, setBorrowerName] = useState('');
  const [borrowerRollId, setBorrowerRollId] = useState('');
  const [borrowDueDate, setBorrowDueDate] = useState('');
  const [borrowNotes, setBorrowNotes] = useState('');
  const [returnRecordId, setReturnRecordId] = useState('');
  const [returnNotes, setReturnNotes] = useState('');
  const [isBorrowSubmitting, setIsBorrowSubmitting] = useState(false);
  const [isReturnSubmitting, setIsReturnSubmitting] = useState(false);

  const fetchEquipment = async () => {
    try {
      const res = await fetch(`/api/equipment/${resolvedParams.id}`);
      const data = await res.json();

      if (res.ok) {
        setEquipment(data);
      } else {
        toast.error(data.error || 'Failed to fetch equipment');
        router.push('/equipment');
      }
    } catch {
      toast.error('Failed to fetch equipment');
      router.push('/equipment');
    }
  };

  const fetchMaintenance = async () => {
    try {
      const res = await fetch(`/api/equipment/${resolvedParams.id}/maintenance?limit=10`);
      const data = await res.json();

      if (res.ok) {
        setMaintenance(data.data);
      }
    } catch {
      // Silently fail
    }
  };

  const fetchActiveBorrowings = async () => {
    try {
      const [borrowedRes, overdueRes] = await Promise.all([
        fetch(`/api/borrowings?equipmentId=${resolvedParams.id}&status=borrowed&limit=10`),
        fetch(`/api/borrowings?equipmentId=${resolvedParams.id}&status=overdue&limit=10`),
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
      await Promise.all([fetchEquipment(), fetchMaintenance(), fetchActiveBorrowings()]);
      setIsLoading(false);
    };
    loadData();
  }, [resolvedParams.id]);

  const handleStatusUpdate = async (newStatus: string) => {
    try {
      const res = await fetch(`/api/equipment/${resolvedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });

      if (res.ok) {
        toast.success(`Status updated to ${newStatus}`);
        fetchEquipment();
      } else {
        const data = await res.json();
        toast.error(data.error || 'Failed to update status');
      }
    } catch {
      toast.error('Failed to update status');
    }
  };

  const handleMaintenanceSubmit = async () => {
    if (!maintenanceDesc.trim()) {
      toast.error('Description is required');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/equipment/${resolvedParams.id}/maintenance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: maintenanceType,
          description: maintenanceDesc,
          maintenanceDate,
          nextMaintenanceDate: nextMaintenanceDate || undefined,
          cost: maintenanceCost,
          vendor: maintenanceVendor || undefined,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        toast.success('Maintenance record added');
        setMaintenanceDialogOpen(false);
        setMaintenanceDesc('');
        setNextMaintenanceDate('');
        setMaintenanceCost(undefined);
        setMaintenanceVendor('');
        fetchEquipment();
        fetchMaintenance();
      } else {
        toast.error(data.error || 'Failed to add maintenance record');
      }
    } catch {
      toast.error('Failed to add maintenance record');
    } finally {
      setIsSubmitting(false);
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

  const handleBorrowSubmit = async () => {
    if (!borrowerName || !borrowerRollId) {
      toast.error('Borrower name and ID are required');
      return;
    }

    setIsBorrowSubmitting(true);
    try {
      const res = await fetch('/api/borrowings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetType: 'equipment',
          equipmentId: resolvedParams.id,
          borrowerName,
          borrowerRollId,
          dueAt: borrowDueDate || undefined,
          notes: borrowNotes || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        toast.success('Equipment borrowed successfully');
        setBorrowDialogOpen(false);
        setBorrowerName('');
        setBorrowerRollId('');
        setBorrowDueDate('');
        setBorrowNotes('');
        await Promise.all([fetchEquipment(), fetchActiveBorrowings()]);
      } else {
        toast.error(data.error || 'Failed to borrow equipment');
      }
    } catch {
      toast.error('Failed to borrow equipment');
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
        toast.success('Equipment returned successfully');
        setReturnDialogOpen(false);
        setReturnRecordId('');
        setReturnNotes('');
        await Promise.all([fetchEquipment(), fetchActiveBorrowings()]);
      } else {
        toast.error(data.error || 'Failed to return equipment');
      }
    } catch {
      toast.error('Failed to return equipment');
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

  if (!equipment) {
    return null;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={equipment.name}
        description={`Asset Tag: ${equipment.assetTag}`}
      >
        <div className="flex gap-2">
          <Link href="/equipment">
            <Button variant="outline">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Button>
          </Link>
          <div className="flex gap-2 bg-muted/50 p-1 rounded-lg">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  Status: {equipment.status}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleStatusUpdate('operational')}>
                  <span className="h-2 w-2 rounded-full bg-green-500 mr-2" />
                  Operational
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleStatusUpdate('maintenance')}>
                  <span className="h-2 w-2 rounded-full bg-blue-500 mr-2" />
                  Maintenance
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleStatusUpdate('repair')}>
                  <span className="h-2 w-2 rounded-full bg-orange-500 mr-2" />
                  Under Repair
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleStatusUpdate('borrowed')}>
                  <span className="h-2 w-2 rounded-full bg-gray-500 mr-2" />
                  Borrowed
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleStatusUpdate('retired')}>
                  <span className="h-2 w-2 rounded-full bg-red-500 mr-2" />
                  Retired
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <Link href={`/equipment/${equipment._id}/edit`}>
            <Button variant="outline">
              <Pencil className="mr-2 h-4 w-4" />
              Edit
            </Button>
          </Link>
          <Button onClick={() => setMaintenanceDialogOpen(true)}>
            <Wrench className="mr-2 h-4 w-4" />
            Log Maintenance
          </Button>
          <Button onClick={() => setBorrowDialogOpen(true)} disabled={equipment.status !== 'operational'}>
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
              <Icon icon="mdi:bulldozer" className="h-5 w-5" />
              Equipment Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              {getStatusBadge(equipment.status)}
            </div>
            {equipment.categoryId && (
              <div>
                <p className="text-sm text-muted-foreground">Category</p>
                <Badge
                  variant="outline"
                  style={{
                    borderColor: equipment.categoryId.colorHex,
                    color: equipment.categoryId.colorHex,
                  }}
                >
                  {equipment.categoryId.name}
                </Badge>
              </div>
            )}
            {equipment.serialNumber && (
              <div>
                <p className="text-sm text-muted-foreground">Serial Number</p>
                <p className="font-medium">{equipment.serialNumber}</p>
              </div>
            )}
            {equipment.description && (
              <div>
                <p className="text-sm text-muted-foreground">Description</p>
                <p className="text-sm">{equipment.description}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Technical Details Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wrench className="h-5 w-5" />
              Technical Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">Manufacturer</p>
              <p className="font-medium">{equipment.manufacturer || 'Not specified'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Model</p>
              <p className="font-medium">{equipment.modelName || 'Not specified'}</p>
            </div>
          </CardContent>
        </Card>

        {/* Location Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              Location Info
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">Current Location</p>
              <p className="font-medium">{equipment.location || 'Not specified'}</p>
            </div>
          </CardContent>
        </Card>

        {/* Financial Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Banknote className="h-5 w-5" />
              Financial Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">Purchase Cost</p>
              <p className="font-medium">
                {equipment.purchaseCost
                  ? formatCurrency(equipment.purchaseCost)
                  : 'Not specified'}
              </p>
            </div>
            {equipment.purchaseDate && (
              <div>
                <p className="text-sm text-muted-foreground">Purchase Date</p>
                <p className="font-medium">{formatDate(equipment.purchaseDate)}</p>
              </div>
            )}
            {equipment.warrantyExpiry && (
              <div>
                <p className="text-sm text-muted-foreground">Warranty Expiry</p>
                <p className="font-medium">{formatDate(equipment.warrantyExpiry)}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Maintenance Info Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Maintenance Info
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">Last Maintenance</p>
              <p className="font-medium">
                {equipment.lastMaintenance
                  ? formatDate(equipment.lastMaintenance)
                  : 'Never'}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Next Maintenance</p>
              <p className="font-medium">
                {equipment.nextMaintenance
                  ? formatDate(equipment.nextMaintenance)
                  : 'Not scheduled'}
              </p>
            </div>
            {equipment.nextMaintenance &&
              new Date(equipment.nextMaintenance) <= new Date() && (
                <div className="rounded-lg bg-yellow-50 p-3 text-sm text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-200">
                  Maintenance is due or overdue
                </div>
              )}
          </CardContent>
        </Card>

        {/* Maintenance History Card */}
        <Card className="md:col-span-2 lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Maintenance History</CardTitle>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setMaintenanceDialogOpen(true)}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Record
            </Button>
          </CardHeader>
          <CardContent>
            {maintenance.length === 0 ? (
              <p className="text-muted-foreground">No maintenance records yet</p>
            ) : (
              <div className="space-y-4">
                {maintenance.map((record) => (
                  <div
                    key={record._id}
                    className="flex items-start justify-between border-b pb-4 last:border-0 last:pb-0"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                        <Wrench className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="font-medium capitalize">{record.type}</p>
                        <p className="text-sm text-muted-foreground">
                          {record.description}
                        </p>
                        {record.vendor && (
                          <p className="text-sm text-muted-foreground">
                            Vendor: {record.vendor}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-medium">
                        {formatDate(record.maintenanceDate)}
                      </p>
                      {record.cost && (
                        <p className="text-sm text-muted-foreground">
                          {formatCurrency(record.cost)}
                        </p>
                      )}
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
              <p className="text-muted-foreground">No active borrowings for this equipment</p>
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
                        Borrowed {formatDate(record.borrowedAt)}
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

      {/* Maintenance Dialog */}
      <Dialog open={maintenanceDialogOpen} onOpenChange={setMaintenanceDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Log Maintenance</DialogTitle>
            <DialogDescription>
              Add a maintenance record for {equipment.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={maintenanceType} onValueChange={setMaintenanceType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="preventive">Preventive</SelectItem>
                  <SelectItem value="corrective">Corrective</SelectItem>
                  <SelectItem value="inspection">Inspection</SelectItem>
                  <SelectItem value="calibration">Calibration</SelectItem>
                  <SelectItem value="repair">Repair</SelectItem>
                  <SelectItem value="upgrade">Upgrade</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Description *</Label>
              <Textarea
                value={maintenanceDesc}
                onChange={(e) => setMaintenanceDesc(e.target.value)}
                placeholder="Describe the maintenance performed..."
                rows={3}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={maintenanceDate}
                  onChange={(e) => setMaintenanceDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Next Maintenance</Label>
                <Input
                  type="date"
                  value={nextMaintenanceDate}
                  onChange={(e) => setNextMaintenanceDate(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Cost</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={maintenanceCost || ''}
                  onChange={(e) =>
                    setMaintenanceCost(
                      e.target.value ? parseFloat(e.target.value) : undefined
                    )
                  }
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-2">
                <Label>Vendor</Label>
                <Input
                  value={maintenanceVendor}
                  onChange={(e) => setMaintenanceVendor(e.target.value)}
                  placeholder="Service provider"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setMaintenanceDialogOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button onClick={handleMaintenanceSubmit} disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Record'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={borrowDialogOpen} onOpenChange={setBorrowDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Borrow Equipment</DialogTitle>
            <DialogDescription>
              Assign {equipment.name} to a user.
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
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Return Equipment</DialogTitle>
            <DialogDescription>
              Mark {equipment.name} as returned.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Select Borrowing Record</Label>
              <Select value={returnRecordId} onValueChange={setReturnRecordId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select record" />
                </SelectTrigger>
                <SelectContent>
                  {activeBorrowings.map((record) => (
                    <SelectItem key={record._id} value={record._id}>
                      {record.borrowerName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                value={returnNotes}
                onChange={(e) => setReturnNotes(e.target.value)}
                placeholder="Condition upon return..."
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
