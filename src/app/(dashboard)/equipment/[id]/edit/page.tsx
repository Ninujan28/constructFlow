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

const equipmentSchema = z.object({
  name: z.string().min(1, 'Name is required').max(200),
  description: z.string().max(1000).optional(),
  categoryId: z.string().min(1, 'Category is required'),
  serialNumber: z.string().max(100).optional(),
  manufacturer: z.string().max(100).optional(),
  modelName: z.string().max(100).optional(),
  location: z.string().max(200).optional(),
  status: z.enum(['operational', 'maintenance', 'repair', 'retired', 'borrowed']).optional(),
  purchaseDate: z.string().optional(),
  purchaseCost: z.number().min(0).optional(),
  warrantyExpiry: z.string().optional(),
});

type EquipmentFormData = z.infer<typeof equipmentSchema>;

interface Category {
  _id: string;
  name: string;
}

export default function EditEquipmentPage({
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
  } = useForm<EquipmentFormData>({
    resolver: zodResolver(equipmentSchema),
  });

  const selectedCategory = watch('categoryId');
  const selectedStatus = watch('status');

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [equipmentRes, catRes] = await Promise.all([
          fetch(`/api/equipment/${resolvedParams.id}`),
          fetch('/api/categories'),
        ]);

        const equipmentData = await equipmentRes.json();
        const catData = await catRes.json();

        if (!equipmentRes.ok) {
          toast.error(equipmentData.error || 'Failed to fetch equipment');
          router.push('/equipment');
          return;
        }

        setCategories(catData.categories || catData);

        reset({
          name: equipmentData.name,
          description: equipmentData.description || '',
          categoryId: equipmentData.categoryId?._id || '',
          serialNumber: equipmentData.serialNumber || '',
          manufacturer: equipmentData.manufacturer || '',
          modelName: equipmentData.modelName || '',
          location: equipmentData.location || '',
          status: equipmentData.status,
          purchaseCost: equipmentData.purchaseCost || undefined,
          purchaseDate: equipmentData.purchaseDate
            ? new Date(equipmentData.purchaseDate).toISOString().split('T')[0]
            : '',
          warrantyExpiry: equipmentData.warrantyExpiry
            ? new Date(equipmentData.warrantyExpiry).toISOString().split('T')[0]
            : '',
        });
      } catch {
        toast.error('Failed to fetch data');
        router.push('/equipment');
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [resolvedParams.id, reset, router]);

  const onSubmit = async (data: EquipmentFormData) => {
    setIsSaving(true);
    try {
      const res = await fetch(`/api/equipment/${resolvedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const result = await res.json();

      if (res.ok) {
        toast.success('Equipment updated successfully');
        router.push(`/equipment/${resolvedParams.id}`);
      } else {
        toast.error(result.error || 'Failed to update equipment');
      }
    } catch {
      toast.error('Failed to update equipment');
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
        title="Edit Equipment"
        description="Update equipment details"
      >
        <Link href={`/equipment/${resolvedParams.id}`}>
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
                  placeholder="Enter equipment name"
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
                  placeholder="Enter equipment description"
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
                <Label htmlFor="serialNumber">Serial Number</Label>
                <Input
                  id="serialNumber"
                  {...register('serialNumber')}
                  placeholder="Enter serial number"
                />
                {errors.serialNumber && (
                  <p className="text-sm text-destructive">
                    {errors.serialNumber.message}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Technical Details */}
          <Card>
            <CardHeader>
              <CardTitle>Technical Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="manufacturer">Manufacturer</Label>
                <Input
                  id="manufacturer"
                  {...register('manufacturer')}
                  placeholder="e.g., Caterpillar, JCB, Leica"
                />
                {errors.manufacturer && (
                  <p className="text-sm text-destructive">
                    {errors.manufacturer.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="modelName">Model</Label>
                <Input
                  id="modelName"
                  {...register('modelName')}
                  placeholder="Enter model name/number"
                />
                {errors.modelName && (
                  <p className="text-sm text-destructive">
                    {errors.modelName.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  {...register('location')}
                  placeholder="e.g., Site A, Sector 1"
                />
                {errors.location && (
                  <p className="text-sm text-destructive">
                    {errors.location.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Select
                  value={selectedStatus}
                  onValueChange={(value) => setValue('status', value as EquipmentFormData['status'])}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="operational">Operational</SelectItem>
                    <SelectItem value="maintenance">Maintenance</SelectItem>
                    <SelectItem value="repair">Under Repair</SelectItem>
                    <SelectItem value="borrowed">Borrowed</SelectItem>
                    <SelectItem value="retired">Retired</SelectItem>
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

          {/* Financial Information */}
          <Card>
            <CardHeader>
              <CardTitle>Financial Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="purchaseCost">Purchase Cost</Label>
                <Input
                  id="purchaseCost"
                  type="number"
                  step="0.01"
                  {...register('purchaseCost', { valueAsNumber: true })}
                  min={0}
                  placeholder="0.00"
                />
                {errors.purchaseCost && (
                  <p className="text-sm text-destructive">
                    {errors.purchaseCost.message}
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
              onClick={() => router.push(`/equipment/${resolvedParams.id}`)}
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
