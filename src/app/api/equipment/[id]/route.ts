import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import dbConnect from '@/lib/db';
import Equipment from '@/models/Equipment';
import Category from '@/models/Category';
import { logActivity } from '@/models/ActivityLog';
import BorrowRecord from '@/models/BorrowRecord';
import { hasPermission } from '@/lib/utils';

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/equipment/[id] - Get single equipment item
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

    // Sync status with active borrow records before returning
    const activeBorrow = await BorrowRecord.findOne({
      equipmentId: id,
      status: { $in: ['borrowed', 'overdue'] },
    }).select('_id').lean();

    if (activeBorrow) {
      await Equipment.updateOne(
        { _id: id, status: { $ne: 'borrowed' } } as Record<string, unknown>,
        { $set: { status: 'borrowed' } } as Record<string, unknown>
      );
    } else {
      await Equipment.updateOne(
        { _id: id, status: 'borrowed' } as Record<string, unknown>,
        { $set: { status: 'operational' } } as Record<string, unknown>
      );
    }

    const equipment = await Equipment.findById(id)
      .populate('categoryId', 'name colorHex')
      .populate('createdBy', 'firstName lastName email')
      .lean();

    if (!equipment) {
      return NextResponse.json(
        { error: 'Equipment not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(equipment);
  } catch (error) {
    console.error('Equipment GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch equipment' },
      { status: 500 }
    );
  }
}

// PUT /api/equipment/[id] - Update equipment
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

    const equipment = await Equipment.findById(id);

    if (!equipment) {
      return NextResponse.json(
        { error: 'Equipment not found' },
        { status: 404 }
      );
    }

    const oldValues = {
      name: equipment.name,
      status: equipment.status,
    };

    // Verify category if changing
    if (body.categoryId && body.categoryId !== equipment.categoryId?.toString()) {
      const categoryExists = await Category.findById(body.categoryId);
      if (!categoryExists) {
        return NextResponse.json(
          { error: 'Category not found' },
          { status: 400 }
        );
      }
    }

    // Check for duplicate serial number if changing
    if (body.serialNumber && body.serialNumber !== equipment.serialNumber) {
      const existingSerial = await Equipment.findOne({ serialNumber: body.serialNumber, _id: { $ne: id } });
      if (existingSerial) {
        return NextResponse.json(
          { error: 'Serial number already exists' },
          { status: 400 }
        );
      }
    }

    // Block status changes while equipment is actively borrowed
    if (body.status && body.status !== equipment.status) {
      const activeBorrowCount = await BorrowRecord.countDocuments({
        equipmentId: id,
        status: { $in: ['borrowed', 'overdue'] },
      });

      if (activeBorrowCount > 0 && body.status !== 'borrowed') {
        return NextResponse.json(
          { error: 'Cannot change status while equipment is borrowed. Please return the equipment first.' },
          { status: 400 }
        );
      }
    }

    const allowedFields = [
      'name',
      'description',
      'categoryId',
      'serialNumber',
      'manufacturer',
      'modelName',
      'location',
      'purchaseDate',
      'purchaseCost',
      'warrantyExpiry',
      'status',
    ] as const;

    allowedFields.forEach((field) => {
      if (body[field] !== undefined) {
        (equipment as unknown as Record<string, unknown>)[field] = body[field];
      }
    });

    await equipment.save();

    await logActivity(
      session.user.id,
      session.user.email,
      'update_equipment',
      'equipment',
      id,
      oldValues,
      body
    );

    return NextResponse.json(equipment);
  } catch (error) {
    console.error('Equipment PUT error:', error);
    return NextResponse.json(
      { error: 'Failed to update equipment' },
      { status: 500 }
    );
  }
}

// DELETE /api/equipment/[id] - Delete equipment
export async function DELETE(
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

    const equipment = await Equipment.findById(id);

    if (!equipment) {
      return NextResponse.json(
        { error: 'Equipment not found' },
        { status: 404 }
      );
    }

    const equipmentData = { name: equipment.name, serialNumber: equipment.serialNumber };

    await Equipment.findByIdAndDelete(id);

    await logActivity(
      session.user.id,
      session.user.email,
      'delete_equipment',
      'equipment',
      id,
      equipmentData,
      undefined
    );

    return NextResponse.json({ message: 'Equipment deleted successfully' });
  } catch (error) {
    console.error('Equipment DELETE error:', error);
    return NextResponse.json(
      { error: 'Failed to delete equipment' },
      { status: 500 }
    );
  }
}
