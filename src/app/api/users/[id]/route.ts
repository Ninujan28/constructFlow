import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import { logActivity } from '@/models/ActivityLog';
import { hasPermission } from '@/lib/utils';

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/users/[id] - Get single user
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

    // Users can view their own profile, superadmins can view all
    if (id !== session.user.id && !hasPermission(session.user.role, 'superadmin')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const user = await User.findById(id)
      .select('-password -resetToken -resetTokenExpiry')
      .lean();

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(user);
  } catch (error) {
    console.error('User GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch user' },
      { status: 500 }
    );
  }
}

// PUT /api/users/[id] - Update user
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

    // Users can update their own profile (limited fields), admins can update all users
    const isSelfUpdate = id === session.user.id;
    const isAdmin = hasPermission(session.user.role, 'admin');

    if (!isSelfUpdate && !isAdmin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const user = await User.findById(id);

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    const oldValues = {
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      status: user.status,
    };

    // Define allowed fields based on role
    let allowedFields: string[];
    if (isAdmin) {
      allowedFields = ['firstName', 'lastName', 'email', 'role', 'phone', 'status', 'avatarUrl'];
    } else {
      // Users can only update their basic info
      allowedFields = ['firstName', 'lastName', 'phone', 'avatarUrl'];
    }

    // Check for email duplication if changing email
    if (body.email && body.email !== user.email) {
      const existingEmail = await User.findOne({ email: body.email.toLowerCase(), _id: { $ne: id } });
      if (existingEmail) {
        return NextResponse.json(
          { error: 'Email already in use' },
          { status: 400 }
        );
      }
      body.email = body.email.toLowerCase();
    }

    // Validate role if changing
    if (body.role) {
      const validRoles = ['superadmin', 'admin'];
      if (!validRoles.includes(body.role)) {
        return NextResponse.json(
          { error: 'Invalid role' },
          { status: 400 }
        );
      }

      // Prevent demoting the last admin
      if (body.role !== 'admin' && user.role === 'admin') {
        const adminCount = await User.countDocuments({ role: 'admin' });
        if (adminCount <= 1) {
          return NextResponse.json(
            { error: 'Cannot remove the last admin' },
            { status: 400 }
          );
        }
      }
    }

    allowedFields.forEach((field) => {
      if (body[field] !== undefined) {
        (user as unknown as Record<string, unknown>)[field] = body[field];
      }
    });

    await user.save();

    await logActivity(
      session.user.id,
      session.user.email,
      'update_user',
      'users',
      id,
      oldValues,
      body
    );

    // Return user without sensitive fields
    const userResponse = {
      _id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role,
      phone: user.phone,
      status: user.status,
      updatedAt: user.updatedAt,
    };

    return NextResponse.json(userResponse);
  } catch (error) {
    console.error('User PUT error:', error);
    return NextResponse.json(
      { error: 'Failed to update user' },
      { status: 500 }
    );
  }
}

// DELETE /api/users/[id] - Delete user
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

    // Prevent self-deletion
    if (id === session.user.id) {
      return NextResponse.json(
        { error: 'Cannot delete your own account' },
        { status: 400 }
      );
    }

    const user = await User.findById(id);

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // Prevent deleting the last admin
    if (user.role === 'admin') {
      const adminCount = await User.countDocuments({ role: 'admin' });
      if (adminCount <= 1) {
        return NextResponse.json(
          { error: 'Cannot delete the last admin' },
          { status: 400 }
        );
      }
    }

    const userData = { email: user.email, role: user.role };

    await User.findByIdAndDelete(id);

    await logActivity(
      session.user.id,
      session.user.email,
      'delete_user',
      'users',
      id,
      userData,
      undefined
    );

    return NextResponse.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('User DELETE error:', error);
    return NextResponse.json(
      { error: 'Failed to delete user' },
      { status: 500 }
    );
  }
}
