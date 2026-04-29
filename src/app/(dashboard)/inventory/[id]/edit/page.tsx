'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft } from 'lucide-react';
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
import toast from 'react-hot-toast';

const inventorySchema = z.object({
  name: z.string().min(1, 'Name is required').max(200),
  description: z.string().max(1000).optional(),
  categoryId: z.string().min(1, 'Category is required'),
  sku: z.string().max(50),
  quantityAvailable: z.number().min(0, 'Quantity cannot be negative'),
  quantityTotal: z.number().min(0, 'Total quantity cannot be negative'),
  unit: z.string().min(1, 'Unit is required'),
  location: z.string().max(200).optional(),
  minimumQuantity: z.number().min(0).optional(),
  status: z.string(),
  unitCost: z.number().min(0).optional(),
  purchaseDate: z.string().optional(),
  warrantyExpiry: z.string().optional(),
});

type InventoryFormData = z.infer<typeof inventorySchema>;

interface Category {
  _id: string;
  name: string;
}

export default function EditInventoryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<InventoryFormData>({
    resolver: zodResolver(inventorySchema),
  });

  const selectedCategory = watch('categoryId');
  const selectedStatus = watch('status');
  const selectedUnit = watch('unit');

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [itemRes, catRes] = await Promise.all([
          fetch(`/api/inventory/${resolvedParams.id}`),
          fetch('/api/categories?type=inventory'),
        ]);

        const itemData = await itemRes.json();
        const catData = await catRes.json();

        if (!itemRes.ok) {
          toast.error(itemData.error || 'Failed to fetch item');
          router.push('/inventory');
          return;
        }

        setCategories(catData);

        // Reset form with item data
        reset({
          name: itemData.name,
          description: itemData.description || '',
          categoryId: itemData.categoryId?._id || '',
          sku: itemData.sku,
          quantityAvailable: itemData.quantityAvailable,
          quantityTotal: itemData.quantityTotal,
          unit: itemData.unit,
          location: itemData.location || '',
          minimumQuantity: itemData.minimumQuantity,
          status: itemData.status,
          unitCost: itemData.unitCost || undefined,
          purchaseDate: itemData.purchaseDate
            ? new Date(itemData.purchaseDate).toISOString().split('T')[0]
            : '',
          warrantyExpiry: itemData.warrantyExpiry
            ? new Date(itemData.warrantyExpiry).toISOString().split('T')[0]
            : '',
        });
      } catch {
        toast.error('Failed to fetch data');
        router.push('/inventory');
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [resolvedParams.id, reset, router]);

  const onSubmit = async (data: InventoryFormData) => {
    setIsSaving(true);
    try {
      const res = await fetch(`/api/inventory/${resolvedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const result = await res.json();

      if (res.ok) {
        toast.success('Item updated successfully');
        router.push(`/inventory/${resolvedParams.id}`);
      } else {
        toast.error(result.error || 'Failed to update item');
      }
    } catch {
      toast.error('Failed to update item');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit Inventory Item"
        description="Update item details"
      >
        <Link href={`/inventory/${resolvedParams.id}`}>
          <Button variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Details
          </Button>
        </Link>
      </PageHeader>

      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="grid gap-6 md:grid-cols-2">
          {/* Basic Information */}
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name *</Label>
                <Input
                  id="name"
                  {...register('name')}
                  placeholder="Enter item name"
                />
                {errors.name && (
                  <p className="text-sm text-destructive">{errors.name.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  {...register('description')}
                  placeholder="Enter item description"
                  rows={4}
                />
                {errors.description && (
                  <p className="text-sm text-destructive">
                    {errors.description.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="categoryId">Category *</Label>
                <Select
                  value={selectedCategory}
                  onValueChange={(value) => setValue('categoryId', value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => (
                      <SelectItem key={cat._id} value={cat._id}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.categoryId && (
                  <p className="text-sm text-destructive">
                    {errors.categoryId.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="sku">SKU</Label>
                <Input id="sku" {...register('sku')} disabled />
                <p className="text-xs text-muted-foreground">
                  SKU cannot be changed
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="status">Status *</Label>
                <Select
                  value={selectedStatus}
                  onValueChange={(value) => setValue('status', value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="available">Available</SelectItem>
                    <SelectItem value="low_stock">Low Stock</SelectItem>
                    <SelectItem value="out_of_stock">Out of Stock</SelectItem>
                    <SelectItem value="discontinued">Discontinued</SelectItem>
                  </SelectContent>
                </Select>
                {errors.status && (
                  <p className="text-sm text-destructive">
                    {errors.status.message}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Stock Information */}
          <Card>
            <CardHeader>
              <CardTitle>Stock Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="quantityAvailable">Available Qty *</Label>
                  <Input
                    id="quantityAvailable"
                    type="number"
                    {...register('quantityAvailable', { valueAsNumber: true })}
                    min={0}
                  />
                  {errors.quantityAvailable && (
                    <p className="text-sm text-destructive">
                      {errors.quantityAvailable.message}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="quantityTotal">Total Qty *</Label>
                  <Input
                    id="quantityTotal"
                    type="number"
                    {...register('quantityTotal', { valueAsNumber: true })}
                    min={0}
                  />
                  {errors.quantityTotal && (
                    <p className="text-sm text-destructive">
                      {errors.quantityTotal.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="unit">Unit *</Label>
                  <Select
                    value={selectedUnit}
                    onValueChange={(value) => setValue('unit', value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select unit" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pcs">Pieces</SelectItem>
                      <SelectItem value="kg">Kilograms</SelectItem>
                      <SelectItem value="lbs">Pounds</SelectItem>
                      <SelectItem value="liters">Liters</SelectItem>
                      <SelectItem value="boxes">Boxes</SelectItem>
                      <SelectItem value="sets">Sets</SelectItem>
                      <SelectItem value="rolls">Rolls</SelectItem>
                    </SelectContent>
                  </Select>
                  {errors.unit && (
                    <p className="text-sm text-destructive">{errors.unit.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="minimumQuantity">Min. Quantity</Label>
                  <Input
                    id="minimumQuantity"
                    type="number"
                    {...register('minimumQuantity', { valueAsNumber: true })}
                    min={0}
                  />
                  {errors.minimumQuantity && (
                    <p className="text-sm text-destructive">
                      {errors.minimumQuantity.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  {...register('location')}
                  placeholder="e.g., Warehouse A, Shelf B3"
                />
                {errors.location && (
                  <p className="text-sm text-destructive">
                    {errors.location.message}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Financial Information */}
          <Card>
            <CardHeader>
              <CardTitle>Financial Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="unitCost">Unit Cost</Label>
                <Input
                  id="unitCost"
                  type="number"
                  step="0.01"
                  {...register('unitCost', { valueAsNumber: true })}
                  min={0}
                  placeholder="0.00"
                />
                {errors.unitCost && (
                  <p className="text-sm text-destructive">
                    {errors.unitCost.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="purchaseDate">Purchase Date</Label>
                <Input
                  id="purchaseDate"
                  type="date"
                  {...register('purchaseDate')}
                />
                {errors.purchaseDate && (
                  <p className="text-sm text-destructive">
                    {errors.purchaseDate.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="warrantyExpiry">Warranty Expiry</Label>
                <Input
                  id="warrantyExpiry"
                  type="date"
                  {...register('warrantyExpiry')}
                />
                {errors.warrantyExpiry && (
                  <p className="text-sm text-destructive">
                    {errors.warrantyExpiry.message}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Submit Button */}
          <div className="md:col-span-2 flex gap-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push(`/inventory/${resolvedParams.id}`)}
              disabled={isSaving}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving} className="flex-1">
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
