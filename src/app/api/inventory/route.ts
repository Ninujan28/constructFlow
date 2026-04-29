import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import dbConnect from '@/lib/db';
import InventoryItem from '@/models/InventoryItem';
import Category from '@/models/Category';
import { logActivity } from '@/models/ActivityLog';
import { hasPermission, generateSKU } from '@/lib/utils';

// GET /api/inventory - List all inventory items
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasPermission(session.user.role, 'admin')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await dbConnect();

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const search = searchParams.get('search') || '';
    const category = searchParams.get('category') || '';
    const status = searchParams.get('status') || '';

    // Build query
    const query: Record<string, unknown> = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { sku: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    if (category) {
      query.categoryId = category;
    }

    if (status) {
      query.status = status;
    }

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      InventoryItem.find(query)
        .populate('categoryId', 'name colorHex')
        .populate('createdBy', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      InventoryItem.countDocuments(query),
    ]);

    return NextResponse.json({
      data: items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('Inventory GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch inventory items' },
      { status: 500 }
    );
  }
}

// POST /api/inventory - Create new inventory item
export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasPermission(session.user.role, 'admin')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await dbConnect();

    const body = await request.json();
    const {
      name,
      description,
      categoryId,
      sku,
      quantityAvailable,
      quantityTotal,
      unit,
      location,
      minimumQuantity,
      unitCost,
      suppliers,
      purchaseDate,
      warrantyExpiry,
    } = body;

    // Validate required fields
    if (!name || !categoryId || !unit) {
      return NextResponse.json(
        { error: 'Name, category, and unit are required' },
        { status: 400 }
      );
    }

    // Verify category exists
    const categoryExists = await Category.findById(categoryId);
    if (!categoryExists) {
      return NextResponse.json(
        { error: 'Category not found' },
        { status: 400 }
      );
    }

    // Generate SKU if not provided
    const finalSKU = sku || generateSKU();

    // Check for duplicate SKU
    const existingSKU = await InventoryItem.findOne({ sku: finalSKU });
    if (existingSKU) {
      return NextResponse.json(
        { error: 'SKU already exists' },
        { status: 400 }
      );
    }

    const item = await InventoryItem.create({
      name,
      description,
      categoryId,
      sku: finalSKU,
      quantityAvailable: quantityAvailable || 0,
      quantityTotal: quantityTotal || quantityAvailable || 0,
      unit,
      location,
      minimumQuantity: minimumQuantity || 5,
      unitCost,
      suppliers: suppliers || [],
      purchaseDate,
      warrantyExpiry,
      createdBy: session.user.id,
    });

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
      'create_inventory',
      'inventory_items',
      item._id.toString(),
      undefined,
      { name, sku: finalSKU }
    );

    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    console.error('Inventory POST error:', error);
    return NextResponse.json(
      { error: 'Failed to create inventory item' },
      { status: 500 }
    );
  }
}
