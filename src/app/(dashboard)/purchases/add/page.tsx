'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/dashboard/page-header';
import { formatCurrency } from '@/lib/utils';
import toast from 'react-hot-toast';

const itemSchema = z.object({
  inventoryItemId: z.string().optional(),
  itemName: z.string().min(1, 'Item name is required'),
  quantity: z.number().min(1, 'Quantity must be at least 1'),
  unitPrice: z.number().min(0, 'Price cannot be negative'),
});

const purchaseSchema = z.object({
  supplierName: z.string().min(1, 'Supplier name is required').max(200),
  supplierContact: z.string().max(200).optional(),
  items: z.array(itemSchema).min(1, 'At least one item is required'),
  status: z.enum(['draft', 'submitted']),
  expectedDelivery: z.string().optional(),
  notes: z.string().max(1000).optional(),
});

type PurchaseFormData = z.infer<typeof purchaseSchema>;

interface InventoryItem {
  _id: string;
  name: string;
  unitCost?: number;
}

export default function AddPurchaseOrderPage() {
  const router = useRouter();
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    watch,
    formState: { errors },
  } = useForm<PurchaseFormData>({
    resolver: zodResolver(purchaseSchema),
    defaultValues: {
      supplierName: '',
      supplierContact: '',
      items: [{ inventoryItemId: '', itemName: '', quantity: 1, unitPrice: 0 }],
      status: 'draft',
      expectedDelivery: '',
      notes: '',
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  const watchItems = watch('items');

  const totalAmount = watchItems?.reduce(
    (sum, item) => sum + (item.quantity || 0) * (item.unitPrice || 0),
    0
  ) || 0;

  useEffect(() => {
    const fetchInventoryItems = async () => {
      try {
        const res = await fetch('/api/inventory?limit=1000');
        const data = await res.json();
        if (res.ok) {
          setInventoryItems(data.data || []);
        }
      } catch {
        console.error('Failed to fetch inventory items');
      }
    };
    fetchInventoryItems();
  }, []);

  const onSubmit = async (data: PurchaseFormData) => {
    setIsLoading(true);
    try {
      // Clean items: remove empty inventoryItemId to avoid ObjectId cast errors
      const cleanedData = {
        ...data,
        items: data.items.map((item) => {
          const { inventoryItemId, ...rest } = item;
          return inventoryItemId ? { ...rest, inventoryItemId } : rest;
        }),
      };

      const res = await fetch('/api/purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cleanedData),
      });

      const result = await res.json();

      if (res.ok) {
        toast.success('Purchase order created successfully');
        router.push('/purchases');
      } else {
        toast.error(result.error || 'Failed to create purchase order');
      }
    } catch {
      toast.error('Failed to create purchase order');
    } finally {
      setIsLoading(false);
    }
  };

  const handleItemSelect = (index: number, itemId: string) => {
    const item = inventoryItems.find((i) => i._id === itemId);
    if (item) {
      setValue(`items.${index}.inventoryItemId`, itemId);
      setValue(`items.${index}.itemName`, item.name);
      if (item.unitCost) {
        setValue(`items.${index}.unitPrice`, item.unitCost);
      }
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Purchase Order"
        description="Create a new purchase order"
      >
        <Link href="/purchases">
          <Button variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
        </Link>
      </PageHeader>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Supplier Info */}
        <Card>
          <CardHeader>
            <CardTitle>Supplier Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="supplierName">
                  Supplier Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="supplierName"
                  {...register('supplierName')}
                  placeholder="Enter supplier name"
                />
                {errors.supplierName && (
                  <p className="text-sm text-red-500">{errors.supplierName.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="supplierContact">Contact Info</Label>
                <Input
                  id="supplierContact"
                  {...register('supplierContact')}
                  placeholder="Phone or email"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Order Items */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Order Items</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                append({ inventoryItemId: '', itemName: '', quantity: 1, unitPrice: 0 })
              }
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Item
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {fields.map((field, index) => (
              <div
                key={field.id}
                className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end border-b pb-4 last:border-0"
              >
                <div className="md:col-span-7 space-y-2">
                  <Label>Item Name</Label>
                  <Input
                    {...register(`items.${index}.itemName`)}
                    placeholder="Enter item name (e.g. Concrete Batch, Plywood)"
                  />
                </div>
                <div className="md:col-span-2 space-y-2">
                  <Label>Quantity</Label>
                  <Input
                    type="number"
                    min="1"
                    {...register(`items.${index}.quantity`, { valueAsNumber: true })}
                  />
                </div>
                <div className="md:col-span-2 space-y-2">
                  <Label>Unit Price</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    {...register(`items.${index}.unitPrice`, { valueAsNumber: true })}
                  />
                </div>
                <div className="md:col-span-1 flex justify-end">
                  {fields.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => remove(index)}
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  )}
                </div>
              </div>
            ))}

            <div className="flex justify-end pt-4 border-t">
              <div className="text-lg font-semibold">
                Total: {formatCurrency(totalAmount)}
              </div>
            </div>

            {errors.items?.message && (
              <p className="text-sm text-red-500">{errors.items.message}</p>
            )}
          </CardContent>
        </Card>

        {/* Order Details */}
        <Card>
          <CardHeader>
            <CardTitle>Order Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={watch('status')}
                  onValueChange={(value) =>
                    setValue('status', value as 'draft' | 'submitted')
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="submitted">Submitted</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="expectedDelivery">Expected Delivery</Label>
                <Input
                  id="expectedDelivery"
                  type="date"
                  {...register('expectedDelivery')}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                {...register('notes')}
                placeholder="Additional notes..."
                rows={3}
              />
            </div>
          </CardContent>
        </Card>

        {/* Submit */}
        <div className="flex justify-end gap-4">
          <Link href="/purchases">
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </Link>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? 'Creating...' : 'Create Purchase Order'}
          </Button>
        </div>
      </form>
    </div>
  );
}
