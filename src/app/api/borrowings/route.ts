import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import dbConnect from '@/lib/db';
import BorrowRecord from '@/models/BorrowRecord';
import InventoryItem from '@/models/InventoryItem';
import InventoryTransaction from '@/models/InventoryTransaction';
import Equipment from '@/models/Equipment';
import Alert from '@/models/Alert';
import User from '@/models/User';
import { logActivity } from '@/models/ActivityLog';
import { hasPermission } from '@/lib/utils';

async function createLowStockAlert(item: {
  name: string;
  sku: string;
  quantityAvailable: number;
  minimumQuantity: number;
}) {
  if (item.quantityAvailable > item.minimumQuantity) {
    return;
  }

  const existingAlert = await Alert.findOne({
    title: 'Low Stock Alert',
    message: { $regex: item.sku },
    isRead: false,
  });

  if (!existingAlert) {
    await Alert.create({
      title: 'Low Stock Alert',
      message: `Item ${item.name} (SKU: ${item.sku}) is running low on stock. Only ${item.quantityAvailable} left.`,
      type: item.quantityAvailable === 0 ? 'error' : 'warning',
    });
  }
}

async function markOverdueRecords() {
  const overdueRecords = await BorrowRecord.find({
    status: 'borrowed',
    dueAt: { $lt: new Date() },
  })
    .populate('inventoryItemId', 'name')
    .populate('equipmentId', 'name');

  for (const record of overdueRecords) {
    const assetName =
      record.assetType === 'inventory'
        ? (record.inventoryItemId as any)?.name
        : (record.equipmentId as any)?.name;
    const borrowerName = record.borrowerName;

    const existingAlert = await Alert.findOne({
      title: 'Overdue Borrowing',
      message: { $regex: record._id.toString() },
      isRead: false,
    });

    if (!existingAlert) {
      await Alert.create({
        title: 'Overdue Borrowing',
        message: `Asset "${assetName}" borrowed by ${borrowerName} is overdue. (ID: ${record._id})`,
        type: 'error',
      });
    }

    record.status = 'overdue';
    await record.save();
  }
}

// GET /api/borrowings - List borrow records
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
    await markOverdueRecords();

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const status = searchParams.get('status') || '';
    const assetType = searchParams.get('assetType') || '';
    const search = searchParams.get('search') || '';
    const inventoryItemId = searchParams.get('inventoryItemId') || '';
    const equipmentId = searchParams.get('equipmentId') || '';

    const query: Record<string, unknown> = {};

    if (status && status !== 'all') {
      query.status = status;
    }

    if (assetType && assetType !== 'all') {
      query.assetType = assetType;
    }

    if (inventoryItemId) {
      query.inventoryItemId = inventoryItemId;
    }

    if (equipmentId) {
      query.equipmentId = equipmentId;
    }

    if (search) {
      const matchingInventory = await InventoryItem.find({
        $or: [
          { name: { $regex: search, $options: 'i' } },
          { sku: { $regex: search, $options: 'i' } },
        ],
      })
        .select('_id')
        .lean();

      const matchingEquipment = await Equipment.find({
        $or: [
          { name: { $regex: search, $options: 'i' } },
          { serialNumber: { $regex: search, $options: 'i' } },
          { manufacturer: { $regex: search, $options: 'i' } },
        ],
      })
        .select('_id')
        .lean();

      query.$or = [
        { borrowerName: { $regex: search, $options: 'i' } },
        { borrowerRollId: { $regex: search, $options: 'i' } },
        { inventoryItemId: { $in: matchingInventory.map((item) => item._id) } },
        { equipmentId: { $in: matchingEquipment.map((item) => item._id) } },
      ];
    }

    const skip = (page - 1) * limit;

    const [records, total] = await Promise.all([
      BorrowRecord.find(query)
        .populate('inventoryItemId', 'name sku unit')
        .populate('equipmentId', 'name serialNumber manufacturer')
        .populate('processedBy', 'firstName lastName email')
        .sort({ borrowedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      BorrowRecord.countDocuments(query),
    ]);

    return NextResponse.json({
      data: records,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('Borrowings GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch borrowings' },
      { status: 500 }
    );
  }
}

// POST /api/borrowings - Create borrow record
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
      assetType,
      inventoryItemId,
      equipmentId,
      borrowerName,
      borrowerRollId,
      quantity,
      dueAt,
      notes,
    } = body;

    if (!assetType || !borrowerName || !borrowerRollId) {
      return NextResponse.json(
        { error: 'Asset type, borrower name and borrower ID are required' },
        { status: 400 }
      );
    }

    if (assetType === 'inventory') {
      if (!inventoryItemId || !quantity || quantity < 1) {
        return NextResponse.json(
          { error: 'Inventory item and quantity are required' },
          { status: 400 }
        );
      }

      const item = await InventoryItem.findById(inventoryItemId);
      if (!item) {
        return NextResponse.json(
          { error: 'Inventory item not found' },
          { status: 404 }
        );
      }

      if (item.quantityAvailable < quantity) {
        return NextResponse.json(
          { error: 'Insufficient stock available' },
          { status: 400 }
        );
      }

      const previousQuantity = item.quantityAvailable;
      const newQuantity = previousQuantity - quantity;

      const borrowRecord = await BorrowRecord.create({
        assetType,
        inventoryItemId,
        borrowerName,
        borrowerRollId,
        quantity,
        dueAt: dueAt ? new Date(dueAt) : undefined,
        notes,
        processedBy: session.user.id,
      });

      await InventoryTransaction.create({
        itemId: inventoryItemId,
        type: 'out',
        quantity,
        previousQuantity,
        newQuantity,
        performedBy: session.user.id,
        notes,
        reason: 'borrow',
      });

      item.quantityAvailable = newQuantity;
      item.status =
        newQuantity === 0
          ? 'out_of_stock'
          : newQuantity <= item.minimumQuantity
            ? 'low_stock'
            : 'available';
      await item.save();
      await createLowStockAlert(item);

      await logActivity(
        session.user.id,
        session.user.email,
        'borrow_inventory',
        'borrow_records',
        borrowRecord._id.toString(),
        undefined,
        { inventoryItemId, borrowerName, borrowerRollId, quantity, newQuantity }
      );

      return NextResponse.json(borrowRecord, { status: 201 });
    }

    if (assetType === 'equipment') {
      if (!equipmentId) {
        return NextResponse.json(
          { error: 'Equipment is required' },
          { status: 400 }
        );
      }

      const equipment = await Equipment.findById(equipmentId);
      if (!equipment) {
        return NextResponse.json(
          { error: 'Equipment not found' },
          { status: 404 }
        );
      }

      if (equipment.status !== 'operational') {
        return NextResponse.json(
          { error: 'Only operational equipment can be borrowed' },
          { status: 400 }
        );
      }

      const activeBorrow = await BorrowRecord.findOne({
        equipmentId,
        status: { $in: ['borrowed', 'overdue'] },
      }).select('_id');

      if (activeBorrow) {
        return NextResponse.json(
          { error: 'Equipment is already borrowed' },
          { status: 400 }
        );
      }

      const borrowRecord = await BorrowRecord.create({
        assetType,
        equipmentId,
        borrowerName,
        borrowerRollId,
        dueAt: dueAt ? new Date(dueAt) : undefined,
        notes,
        processedBy: session.user.id,
      });

      equipment.status = 'borrowed';
      await equipment.save();

      await logActivity(
        session.user.id,
        session.user.email,
        'borrow_equipment',
        'borrow_records',
        borrowRecord._id.toString(),
        undefined,
        { equipmentId, borrowerName, borrowerRollId }
      );

      return NextResponse.json(borrowRecord, { status: 201 });
    }

    return NextResponse.json(
      { error: 'Invalid asset type' },
      { status: 400 }
    );
  } catch (error) {
    console.error('Borrowings POST error:', error);
    return NextResponse.json(
      { error: 'Failed to create borrowing' },
      { status: 500 }
    );
  }
}
