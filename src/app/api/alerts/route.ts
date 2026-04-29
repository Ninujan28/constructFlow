import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import dbConnect from '@/lib/db';
import Alert from '@/models/Alert';
import { logActivity } from '@/models/ActivityLog';
import { hasPermission } from '@/lib/utils';

// GET /api/alerts - List all alerts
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
    const type = searchParams.get('type') || '';
    const isRead = searchParams.get('isRead');

    const query: Record<string, unknown> = {};

    if (type) {
      query.type = type;
    }

    if (isRead !== null && isRead !== undefined) {
      query.isRead = isRead === 'true';
    }

    // Filter by user's role or specific user targeting
    const roleQuery = {
      $or: [
        { targetRole: session.user.role },
        { targetUser: session.user.id },
        { targetRole: { $exists: false }, targetUser: { $exists: false } },
      ],
    };

    // Hide legacy placeholder alerts that were used in old static UI.
    const legacyDummyFilter = {
      $nor: [
        {
          title: 'Low Stock Alert',
          message: '5 items are running low on stock',
        },
        {
          title: 'Maintenance Due',
          message: '3 equipment items need maintenance',
        },
      ],
    };

    // Exclude already-expired alerts even before Mongo TTL cleanup runs.
    const activeAlertFilter = {
      $or: [
        { expiresAt: { $exists: false } },
        { expiresAt: null },
        { expiresAt: { $gt: new Date() } },
      ],
    };

    const combinedQuery = {
      $and: [query, roleQuery, legacyDummyFilter, activeAlertFilter],
    };

    const skip = (page - 1) * limit;

    const [alerts, total] = await Promise.all([
      Alert.find(combinedQuery)
        .populate('targetUser', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Alert.countDocuments(combinedQuery),
    ]);

    return NextResponse.json({
      data: alerts,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('Alerts GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch alerts' },
      { status: 500 }
    );
  }
}

// POST /api/alerts - Create new alert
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
    const { title, message, type, targetRole, targetUser, expiresAt } = body;

    if (!title || !message) {
      return NextResponse.json(
        { error: 'Title and message are required' },
        { status: 400 }
      );
    }

    const validTypes = ['info', 'warning', 'error', 'success'];
    if (type && !validTypes.includes(type)) {
      return NextResponse.json(
        { error: 'Invalid alert type' },
        { status: 400 }
      );
    }

    const alert = await Alert.create({
      title,
      message,
      type: type || 'info',
      targetRole,
      targetUser,
      expiresAt: expiresAt ? new Date(expiresAt) : undefined,
    });

    await logActivity(
      session.user.id,
      session.user.email,
      'create_alert',
      'alerts',
      alert._id.toString(),
      undefined,
      { title, type, targetRole }
    );

    return NextResponse.json(alert, { status: 201 });
  } catch (error) {
    console.error('Alerts POST error:', error);
    return NextResponse.json(
      { error: 'Failed to create alert' },
      { status: 500 }
    );
  }
}
