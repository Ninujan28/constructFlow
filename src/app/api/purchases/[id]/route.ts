import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import dbConnect from '@/lib/db';
import PurchaseOrder from '@/models/PurchaseOrder';
import { logActivity } from '@/models/ActivityLog';
import { hasPermission } from '@/lib/utils';

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/purchases/[id] - Get single purchase order
export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await dbConnect();

    const { id } = await params;

    const order = await PurchaseOrder.findById(id)
      .populate('requestedBy', 'firstName lastName email')
      .populate('approvedBy', 'firstName lastName email')
      .lean();

    if (!order) {
      return NextResponse.json(
        { error: 'Purchase order not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(order);
  } catch (error) {
    console.error('Purchase GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch purchase order' },
      { status: 500 }
    );
  }
}

// PUT /api/purchases/[id] - Update purchase order
export async function PUT(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await dbConnect();

    const { id } = await params;
    const body = await request.json();

    const order = await PurchaseOrder.findById(id);
    if (!order) {
      return NextResponse.json(
        { error: 'Purchase order not found' },
        { status: 404 }
      );
    }

    const allowedFields = [
      'supplierName',
      'supplierContact',
      'items',
      'status',
      'expectedDelivery',
      'notes',
    ];

    const oldValues: Record<string, unknown> = {};
    const newValues: Record<string, unknown> = {};

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        oldValues[field] = order.get(field);
        newValues[field] = body[field];
        order.set(field, body[field]);
      }
    }

    // Handle status transitions
    if (body.status === 'approved' && hasPermission(session.user.role, 'admin')) {
      order.approvedBy = session.user.id as unknown as typeof order.approvedBy;
    }

    if (body.status === 'ordered') {
      order.orderDate = new Date();
    }

    if (body.status === 'received') {
      order.receivedDate = new Date();
    }

    // Recalculate total if items changed
    if (body.items && Array.isArray(body.items)) {
      order.totalAmount = body.items.reduce(
        (sum: number, item: { quantity: number; unitPrice: number }) =>
          sum + item.quantity * item.unitPrice,
        0
      );
    }

    await order.save();

    await logActivity(
      session.user.id,
      session.user.email,
      'update_purchase_order',
      'purchases',
      id,
      oldValues,
      newValues
    );

    return NextResponse.json(order);
  } catch (error) {
    console.error('Purchase PUT error:', error);
    return NextResponse.json(
      { error: 'Failed to update purchase order' },
      { status: 500 }
    );
  }
}

// DELETE /api/purchases/[id] - Delete purchase order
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

    const order = await PurchaseOrder.findById(id);
    if (!order) {
      return NextResponse.json(
        { error: 'Purchase order not found' },
        { status: 404 }
      );
    }

    await PurchaseOrder.findByIdAndDelete(id);

    await logActivity(
      session.user.id,
      session.user.email,
      'delete_purchase_order',
      'purchases',
      id,
      { poNumber: order.poNumber, supplierName: order.supplierName },
      undefined
    );

    return NextResponse.json({ message: 'Purchase order deleted successfully' });
  } catch (error) {
    console.error('Purchase DELETE error:', error);
    return NextResponse.json(
      { error: 'Failed to delete purchase order' },
      { status: 500 }
    );
  }
}
