import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import dbConnect from '@/lib/db';
import PurchaseOrder from '@/models/PurchaseOrder';
import { logActivity } from '@/models/ActivityLog';

// GET /api/purchases - List all purchase orders
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await dbConnect();

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const status = searchParams.get('status') || '';
    const search = searchParams.get('search') || '';

    const query: Record<string, unknown> = {};

    if (status) {
      query.status = status;
    }

    if (search) {
      query.$or = [
        { poNumber: { $regex: search, $options: 'i' } },
        { supplierName: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      PurchaseOrder.find(query)
        .populate('requestedBy', 'firstName lastName email')
        .populate('approvedBy', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      PurchaseOrder.countDocuments(query),
    ]);

    return NextResponse.json({
      data: orders,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('Purchases GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch purchase orders' },
      { status: 500 }
    );
  }
}

// POST /api/purchases - Create new purchase order
export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await dbConnect();

    const body = await request.json();
    const {
      supplierName,
      supplierContact,
      items,
      status,
      expectedDelivery,
      notes,
    } = body;

    if (!supplierName) {
      return NextResponse.json(
        { error: 'Supplier name is required' },
        { status: 400 }
      );
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: 'At least one item is required' },
        { status: 400 }
      );
    }

    // Calculate total amount
    const totalAmount = items.reduce(
      (sum: number, item: any) =>
        sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
      0
    );

    // Set totalPrice for each item and strip empty inventoryItemId
    const processedItems = items.map((item: any) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unitPrice) || 0;
      const cleaned: Record<string, any> = {
        itemName: item.itemName,
        quantity: qty,
        unitPrice: price,
        totalPrice: qty * price,
      };
      // Only include inventoryItemId if it's a valid non-empty string
      if (item.inventoryItemId && String(item.inventoryItemId).trim() !== '') {
        cleaned.inventoryItemId = item.inventoryItemId;
      }
      return cleaned;
    });

    const orderDate = new Date();
    let deliveryDate: Date | undefined = undefined;
    if (expectedDelivery) {
      const parsedDate = new Date(expectedDelivery);
      if (!isNaN(parsedDate.getTime())) {
        deliveryDate = parsedDate;
      }
    }

    const order = await PurchaseOrder.create({
      supplierName,
      supplierContact,
      items: processedItems,
      status: status || 'draft',
      totalAmount,
      requestedBy: session.user.id,
      expectedDelivery: deliveryDate,
      notes,
    });

    await logActivity(
      session.user.id,
      session.user.email,
      'create_purchase_order',
      'purchases',
      order._id.toString(),
      undefined,
      { supplierName, totalAmount, itemCount: items.length }
    );

    return NextResponse.json(order, { status: 201 });
  } catch (error: any) {
    console.error('Purchases POST error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to create purchase order' },
      { status: 500 }
    );
  }
}
