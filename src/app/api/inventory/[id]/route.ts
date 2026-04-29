import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import dbConnect from '@/lib/db';
import InventoryItem from '@/models/InventoryItem';
import Category from '@/models/Category';
import { logActivity } from '@/models/ActivityLog';
import { hasPermission } from '@/lib/utils';

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/inventory/[id] - Get single inventory item
export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasPermission(session.user.role, 'admin')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await dbConnect();

    const { id } = await params;

    const item = await InventoryItem.findById(id)
      .populate('categoryId', 'name colorHex')
      .populate('createdBy', 'firstName lastName email')
      .lean();

    if (!item) {
      return NextResponse.json(
        { error: 'Inventory item not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(item);
  } catch (error) {
    console.error('Inventory GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch inventory item' },
      { status: 500 }
    );
  }
}

// PUT /api/inventory/[id] - Update inventory item
export async function PUT(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasPermission(session.user.role, 'admin')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await dbConnect();

    const { id } = await params;
    const body = await request.json();

    const item = await InventoryItem.findById(id);

    if (!item) {
      return NextResponse.json(
        { error: 'Inventory item not found' },
        { status: 404 }
      );
    }

    // Store old values for activity log
    const oldValues = {
      name: item.name,
      quantityAvailable: item.quantityAvailable,
      quantityTotal: item.quantityTotal,
      status: item.status,
    };

    // If changing category, verify it exists
    if (body.categoryId && body.categoryId !== item.categoryId?.toString()) {
      const categoryExists = await Category.findById(body.categoryId);
      if (!categoryExists) {
        return NextResponse.json(
          { error: 'Category not found' },
          { status: 400 }
        );
      }
    }

    // If changing SKU, check for duplicates
    if (body.sku && body.sku !== item.sku) {
      const existingSKU = await InventoryItem.findOne({ sku: body.sku, _id: { $ne: id } });
      if (existingSKU) {
        return NextResponse.json(
          { error: 'SKU already exists' },
          { status: 400 }
        );
      }
    }

    // Update allowed fields
    const allowedFields = [
      'name',
      'description',
      'categoryId',
      'sku',
      'quantityAvailable',
      'quantityTotal',
      'unit',
      'location',
      'minimumQuantity',
      'status',
      'unitCost',
      'suppliers',
      'purchaseDate',
      'warrantyExpiry',
      'imageUrl',
    ] as const;

    allowedFields.forEach((field) => {
      if (body[field] !== undefined) {
        (item as unknown as Record<string, unknown>)[field] = body[field];
      }
    });

    await item.save();

    // Generate Low Stock Alert if needed
    if (item.quantityAvailable <= item.minimumQuantity) {
      const Alert = (await import('@/models/Alert')).default;
      const existingAlert = await Alert.findOne({
        title: 'Low Stock Alert',
        message: { $regex: item.sku },
        isRead: false
      });

      if (!existingAlert) {
        await Alert.create({
          title: 'Low Stock Alert',
          message: `Item ${item.name} (SKU: ${item.sku}) is running low on stock. Only ${item.quantityAvailable} left.`,
          type: item.quantityAvailable === 0 ? 'error' : 'warning',
        });
      }
    }

    // Log activity
    await logActivity(
      session.user.id,
      session.user.email,
      'update_inventory',
      'inventory_items',
      id,
      oldValues,
      body
    );

    return NextResponse.json(item);
  } catch (error) {
    console.error('Inventory PUT error:', error);
    return NextResponse.json(
      { error: 'Failed to update inventory item' },
      { status: 500 }
    );
  }
}

// DELETE /api/inventory/[id] - Delete inventory item
export async function DELETE(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Only admins can delete
    if (!hasPermission(session.user.role, 'admin')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await dbConnect();

    const { id } = await params;

    const item = await InventoryItem.findById(id);

    if (!item) {
      return NextResponse.json(
        { error: 'Inventory item not found' },
        { status: 404 }
      );
    }

    const itemData = { name: item.name, sku: item.sku };

    await InventoryItem.findByIdAndDelete(id);

    // Log activity
    await logActivity(
      session.user.id,
      session.user.email,
      'delete_inventory',
      'inventory_items',
      id,
      itemData,
      undefined
    );

    return NextResponse.json({ message: 'Inventory item deleted successfully' });
  } catch (error) {
    console.error('Inventory DELETE error:', error);
    return NextResponse.json(
      { error: 'Failed to delete inventory item' },
      { status: 500 }
    );
  }
}
