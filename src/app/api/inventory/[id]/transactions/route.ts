import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import dbConnect from '@/lib/db';
import InventoryItem from '@/models/InventoryItem';
import InventoryTransaction from '@/models/InventoryTransaction';
import Alert from '@/models/Alert';
import { logActivity } from '@/models/ActivityLog';
import { hasPermission } from '@/lib/utils';

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/inventory/[id]/transactions - Get transaction history for an item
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
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');

    const skip = (page - 1) * limit;

    const [transactions, total] = await Promise.all([
      InventoryTransaction.find({ itemId: id })
        .populate('performedBy', 'firstName lastName email')
        .sort({ transactionDate: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      InventoryTransaction.countDocuments({ itemId: id }),
    ]);

    return NextResponse.json({
      data: transactions,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('Transactions GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch transactions' },
      { status: 500 }
    );
  }
}

// POST /api/inventory/[id]/transactions - Create stock adjustment
export async function POST(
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
    const { type, quantity, notes, reason } = body;

    // Validate required fields
    if (!type || quantity === undefined || quantity === 0) {
      return NextResponse.json(
        { error: 'Transaction type and quantity are required' },
        { status: 400 }
      );
    }

    const validTypes = ['in', 'out', 'adjustment'];
    if (!validTypes.includes(type)) {
      return NextResponse.json(
        { error: 'Invalid transaction type' },
        { status: 400 }
      );
    }

    const item = await InventoryItem.findById(id);

    if (!item) {
      return NextResponse.json(
        { error: 'Inventory item not found' },
        { status: 404 }
      );
    }

    const previousQuantity = item.quantityAvailable;
    let newQuantity: number;

    // Calculate new quantity based on transaction type
    switch (type) {
      case 'in':
        newQuantity = previousQuantity + Math.abs(quantity);
        break;
      case 'out':
        newQuantity = previousQuantity - Math.abs(quantity);
        if (newQuantity < 0) {
          return NextResponse.json(
            { error: 'Insufficient stock available' },
            { status: 400 }
          );
        }
        break;
      case 'adjustment':
        // Adjustment can be positive or negative
        newQuantity = previousQuantity + quantity;
        if (newQuantity < 0) {
          return NextResponse.json(
            { error: 'Adjustment would result in negative stock' },
            { status: 400 }
          );
        }
        break;
      default:
        newQuantity = previousQuantity;
    }

    // Create transaction record
    const transaction = await InventoryTransaction.create({
      itemId: id,
      type,
      quantity: Math.abs(quantity),
      previousQuantity,
      newQuantity,
      performedBy: session.user.id,
      notes,
      reason,
    });

    // Update item quantity
    item.quantityAvailable = newQuantity;

    // Update status based on quantity
    if (newQuantity === 0) {
      item.status = 'out_of_stock';
    } else if (newQuantity <= item.minimumQuantity) {
      item.status = 'low_stock';
    } else {
      item.status = 'available';
    }

    await item.save();

    if (item.quantityAvailable <= item.minimumQuantity) {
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

    // Log activity
    await logActivity(
      session.user.id,
      session.user.email,
      'stock_adjustment',
      'inventory_transactions',
      transaction._id.toString(),
      { itemId: id, previousQuantity },
      { itemId: id, type, quantity, newQuantity }
    );

    return NextResponse.json({
      transaction,
      item: {
        _id: item._id,
        name: item.name,
        quantityAvailable: item.quantityAvailable,
        status: item.status,
      },
    }, { status: 201 });
  } catch (error) {
    console.error('Transaction POST error:', error);
    return NextResponse.json(
      { error: 'Failed to create transaction' },
      { status: 500 }
    );
  }
}
