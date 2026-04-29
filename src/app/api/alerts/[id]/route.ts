import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import dbConnect from '@/lib/db';
import Alert from '@/models/Alert';
import { logActivity } from '@/models/ActivityLog';
import { hasPermission } from '@/lib/utils';

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/alerts/[id] - Get single alert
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

    const alert = await Alert.findById(id)
      .populate('targetUser', 'firstName lastName email')
      .lean();

    if (!alert) {
      return NextResponse.json(
        { error: 'Alert not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(alert);
  } catch (error) {
    console.error('Alert GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch alert' },
      { status: 500 }
    );
  }
}

// PUT /api/alerts/[id] - Update alert (mark as read, update content)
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

    const alert = await Alert.findById(id);

    if (!alert) {
      return NextResponse.json(
        { error: 'Alert not found' },
        { status: 404 }
      );
    }

    const oldValues = {
      isRead: alert.isRead,
      title: alert.title,
      message: alert.message,
    };

    // Update allowed fields
    const allowedFields = ['title', 'message', 'type', 'isRead', 'expiresAt'] as const;
    allowedFields.forEach((field) => {
      if (body[field] !== undefined) {
        (alert as unknown as Record<string, unknown>)[field] = body[field];
      }
    });

    await alert.save();

    await logActivity(
      session.user.id,
      session.user.email,
      body.isRead ? 'read_alert' : 'update_alert',
      'alerts',
      id,
      oldValues,
      body
    );

    return NextResponse.json(alert);
  } catch (error) {
    console.error('Alert PUT error:', error);
    return NextResponse.json(
      { error: 'Failed to update alert' },
      { status: 500 }
    );
  }
}

// DELETE /api/alerts/[id] - Delete alert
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

    const alert = await Alert.findById(id);

    if (!alert) {
      return NextResponse.json(
        { error: 'Alert not found' },
        { status: 404 }
      );
    }

    const alertData = { title: alert.title, type: alert.type };

    await Alert.findByIdAndDelete(id);

    await logActivity(
      session.user.id,
      session.user.email,
      'delete_alert',
      'alerts',
      id,
      alertData,
      undefined
    );

    return NextResponse.json({ message: 'Alert deleted successfully' });
  } catch (error) {
    console.error('Alert DELETE error:', error);
    return NextResponse.json(
      { error: 'Failed to delete alert' },
      { status: 500 }
    );
  }
}
