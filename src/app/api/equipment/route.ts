import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import dbConnect from '@/lib/db';
import Equipment from '@/models/Equipment';
import BorrowRecord from '@/models/BorrowRecord';
import Category from '@/models/Category';
import { logActivity } from '@/models/ActivityLog';
import { hasPermission } from '@/lib/utils';

// GET /api/equipment - List all equipment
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

    // --- Sync equipment statuses with active borrow records ---
    // Find all equipment IDs that have an active borrow record
    const activeBorrows = await BorrowRecord.find({
      assetType: 'equipment',
      status: { $in: ['borrowed', 'overdue'] },
    }).select('equipmentId').lean();

    const borrowedEquipmentIds = (activeBorrows as unknown as Array<{ equipmentId?: { toString(): string } }>)
      .map((b) => b.equipmentId?.toString())
      .filter(Boolean);

    // Mark equipment as 'borrowed' if it has an active borrow but isn't already 'borrowed'
    if (borrowedEquipmentIds.length > 0) {
      await Equipment.updateMany(
        { _id: { $in: borrowedEquipmentIds }, status: { $ne: 'borrowed' } } as Record<string, unknown>,
        { $set: { status: 'borrowed' } } as Record<string, unknown>
      );
    }

    // Mark equipment back to 'operational' if it's stuck as 'borrowed' but has no active borrow
    await Equipment.updateMany(
      { status: 'borrowed', _id: { $nin: borrowedEquipmentIds } } as Record<string, unknown>,
      { $set: { status: 'operational' } } as Record<string, unknown>
    );
    // --- End sync ---

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const search = searchParams.get('search') || '';
    const category = searchParams.get('category') || '';
    const status = searchParams.get('status') || '';
    const location = searchParams.get('location') || '';

    const query: Record<string, unknown> = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { assetTag: { $regex: search, $options: 'i' } },
        { serialNumber: { $regex: search, $options: 'i' } },
        { manufacturer: { $regex: search, $options: 'i' } },
        { modelName: { $regex: search, $options: 'i' } },
      ];
    }

    if (category) {
      query.categoryId = category;
    }

    if (status) {
      query.status = status;
    }

    if (location) {
      query.location = { $regex: location, $options: 'i' };
    }

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Equipment.find(query)
        .populate('categoryId', 'name colorHex')
        .populate('createdBy', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Equipment.countDocuments(query),
    ]);

    return NextResponse.json({
      data: items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('Equipment GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch equipment' },
      { status: 500 }
    );
  }
}

// POST /api/equipment - Create new equipment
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
      serialNumber,
      manufacturer,
      modelName,
      location,
      purchaseDate,
      purchaseCost,
      warrantyExpiry,
      status,
    } = body;

    if (!name) {
      return NextResponse.json(
        { error: 'Name is required' },
        { status: 400 }
      );
    }

    // Verify category exists if provided
    if (categoryId) {
      const categoryExists = await Category.findById(categoryId);
      if (!categoryExists) {
        return NextResponse.json(
          { error: 'Category not found' },
          { status: 400 }
        );
      }
    }

    // Check for duplicate serial number if provided
    if (serialNumber) {
      const existingSerial = await Equipment.findOne({ serialNumber });
      if (existingSerial) {
        return NextResponse.json(
          { error: 'Serial number already exists' },
          { status: 400 }
        );
      }
    }

    const equipment = await Equipment.create({
      name,
      description,
      categoryId,
      serialNumber,
      manufacturer,
      modelName,
      location,
      purchaseDate,
      purchaseCost,
      warrantyExpiry,
      status: status || 'operational',
      createdBy: session.user.id,
    });

    await logActivity(
      session.user.id,
      session.user.email,
      'create_equipment',
      'equipment',
      equipment._id.toString(),
      undefined,
      { name, serialNumber }
    );

    return NextResponse.json(equipment, { status: 201 });
  } catch (error) {
    console.error('Equipment POST error:', error);
    return NextResponse.json(
      { error: 'Failed to create equipment' },
      { status: 500 }
    );
  }
}
