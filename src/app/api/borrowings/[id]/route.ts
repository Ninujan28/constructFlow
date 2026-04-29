import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import dbConnect from '@/lib/db';
import BorrowRecord from '@/models/BorrowRecord';
import InventoryItem from '@/models/InventoryItem';
import InventoryTransaction from '@/models/InventoryTransaction';
import Equipment from '@/models/Equipment';
import Alert from '@/models/Alert';
import { logActivity } from '@/models/ActivityLog';
import { hasPermission } from '@/lib/utils';

interface RouteParams {
  params: Promise<{ id: string }>;
}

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

async function markOverdue(recordId: string) {
  await BorrowRecord.updateOne(
    {
      _id: recordId,
      status: 'borrowed',
      dueAt: { $lt: new Date() },
    },
    { $set: { status: 'overdue' } }
  );
}

// GET /api/borrowings/[id] - Get single borrow record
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
    await markOverdue(id);

    const record = await BorrowRecord.findById(id)
      .populate('inventoryItemId', 'name sku unit')
      .populate('equipmentId', 'name serialNumber manufacturer')
      .populate('processedBy', 'firstName lastName email')
      .lean();

    if (!record) {
      return NextResponse.json({ error: 'Borrowing not found' }, { status: 404 });
    }

    return NextResponse.json(record);
  } catch (error) {
    console.error('Borrowing GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch borrowing' },
      { status: 500 }
    );
  }
}

// PUT /api/borrowings/[id] - Return borrowed item/equipment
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
    await markOverdue(id);

    const body = await request.json();
    const { action, notes } = body;

    if (action !== 'return') {
      return NextResponse.json(
        { error: 'Only return action is supported' },
        { status: 400 }
      );
    }

    const record = await BorrowRecord.findById(id);
    if (!record) {
      return NextResponse.json({ error: 'Borrowing not found' }, { status: 404 });
    }

    if (record.status === 'returned') {
      return NextResponse.json(
        { error: 'Borrowing has already been returned' },
        { status: 400 }
      );
    }

    if (record.assetType === 'inventory') {
      const item = await InventoryItem.findById(record.inventoryItemId);
      if (!item) {
        return NextResponse.json(
          { error: 'Inventory item not found' },
          { status: 404 }
        );
      }

      const returnQuantity = record.quantity || 0;
      const previousQuantity = item.quantityAvailable;
      const newQuantity = previousQuantity + returnQuantity;

      await InventoryTransaction.create({
        itemId: item._id,
        type: 'in',
        quantity: returnQuantity,
        previousQuantity,
        newQuantity,
        performedBy: session.user.id,
        notes,
        reason: 'return',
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
    } else {
      const equipment = await Equipment.findById(record.equipmentId);
      if (!equipment) {
        return NextResponse.json(
          { error: 'Equipment not found' },
          { status: 404 }
        );
      }

      if (equipment.status === 'borrowed') {
        equipment.status = 'operational';
        await equipment.save();
      }
    }

    const oldStatus = record.status;
    record.status = 'returned';
    record.returnedAt = new Date();
    if (notes) {
      record.notes = record.notes
        ? `${record.notes}\n\nReturn Notes: ${notes}`
        : `Return Notes: ${notes}`;
    }
    await record.save();

    await logActivity(
      session.user.id,
      session.user.email,
      'return_borrowed_asset',
      'borrow_records',
      id,
      { status: oldStatus },
      { status: 'returned', returnedAt: record.returnedAt }
    );

    return NextResponse.json(record);
  } catch (error) {
    console.error('Borrowing PUT error:', error);
    return NextResponse.json(
      { error: 'Failed to update borrowing' },
      { status: 500 }
    );
  }
}
