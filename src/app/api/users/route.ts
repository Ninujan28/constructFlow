import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import Alert from '@/models/Alert';
import { logActivity } from '@/models/ActivityLog';
import { hasPermission } from '@/lib/utils';

// GET /api/users - List all users
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const borrowerLookup = request.nextUrl.searchParams.get('borrowers') === 'true';

    if (!hasPermission(session.user.role, 'superadmin') && !borrowerLookup) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await dbConnect();

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const search = searchParams.get('search') || '';
    const role = searchParams.get('role') || '';
    const status = searchParams.get('status') || '';

    const query: Record<string, unknown> = {};

    if (search) {
      query.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    if (role) {
      query.role = role;
    }

    if (status) {
      query.status = status;
    } else if (borrowerLookup) {
      query.status = 'active';
    }

    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      User.find(query)
        .select(
          borrowerLookup
            ? 'firstName lastName email role status'
            : '-password -resetToken -resetTokenExpiry'
        )
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(query),
    ]);

    return NextResponse.json({
      data: users,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('Users GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch users' },
      { status: 500 }
    );
  }
}

// POST /api/users - Create new user (admin only)
export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Only admins can create users directly
    if (!hasPermission(session.user.role, 'admin')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await dbConnect();

    const body = await request.json();
    const { firstName, lastName, email, password, role, phone, status } = body;

    if (!firstName || !lastName || !email || !password) {
      return NextResponse.json(
        { error: 'First name, last name, email, and password are required' },
        { status: 400 }
      );
    }

    // Check if email exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return NextResponse.json(
        { error: 'Email already registered' },
        { status: 400 }
      );
    }

    const validRoles = ['superadmin', 'admin'];
    if (role && !validRoles.includes(role)) {
      return NextResponse.json(
        { error: 'Invalid role' },
        { status: 400 }
      );
    }

    const user = await User.create({
      firstName,
      lastName,
      email: email.toLowerCase(),
      username: email.toLowerCase().split('@')[0],
      password,
      role: email.toLowerCase() === 'ninujan.20221904@iit.ac.lk' ? 'superadmin' : (role || 'admin'),
      phone,
      status: status || 'active',
    });

    await logActivity(
      session.user.id,
      session.user.email,
      'create_user',
      'users',
      user._id.toString(),
      undefined,
      { email, role: email.toLowerCase() === 'ninujan.20221904@iit.ac.lk' ? 'superadmin' : (role || 'admin') }
    );

    const creatorDisplay = session.user.name || session.user.email;
    await Alert.create({
      title: 'New user added',
      message: `${firstName} ${lastName} (${email.toLowerCase()}) was added by ${creatorDisplay}.`,
      type: 'info',
      targetRole: 'superadmin',
    });

    // Return user without password
    const userResponse = {
      _id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role,
      phone: user.phone,
      status: user.status,
      createdAt: user.createdAt,
    };

    return NextResponse.json(userResponse, { status: 201 });
  } catch (error) {
    console.error('Users POST error:', error);
    return NextResponse.json(
      { error: 'Failed to create user' },
      { status: 500 }
    );
  }
}
