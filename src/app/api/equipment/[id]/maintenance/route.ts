import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import dbConnect from '@/lib/db';
import Equipment from '@/models/Equipment';
import MaintenanceRecord from '@/models/MaintenanceRecord';
import { logActivity } from '@/models/ActivityLog';
import { hasPermission } from '@/lib/utils';

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/equipment/[id]/maintenance - Get maintenance history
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

    const [records, total] = await Promise.all([
      MaintenanceRecord.find({ equipmentId: id })
        .populate('performedBy', 'firstName lastName email')
        .sort({ maintenanceDate: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      MaintenanceRecord.countDocuments({ equipmentId: id }),
    ]);

    return NextResponse.json({
      data: records,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('Maintenance GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch maintenance records' },
      { status: 500 }
    );
  }
}

// POST /api/equipment/[id]/maintenance - Create maintenance record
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
    const {
      type,
      description,
      maintenanceDate,
      nextMaintenanceDate,
      cost,
    } = body;

    if (!type || !description) {
      return NextResponse.json(
        { error: 'Type and description are required' },
        { status: 400 }
      );
    }

    const validTypes = ['routine', 'repair', 'inspection', 'upgrade'];
    if (!validTypes.includes(type)) {
      return NextResponse.json(
        { error: 'Invalid maintenance type' },
        { status: 400 }
      );
    }

    const equipment = await Equipment.findById(id);

    if (!equipment) {
      return NextResponse.json(
        { error: 'Equipment not found' },
        { status: 404 }
      );
    }

    const record = await MaintenanceRecord.create({
      equipmentId: id,
      type,
      description,
      maintenanceDate: maintenanceDate || new Date(),
      nextMaintenanceDate,
      cost,
      performedBy: session.user.id,
      createdBy: session.user.id,
    });

    // Update equipment's next maintenance date
    if (nextMaintenanceDate) {
      equipment.nextMaintenance = new Date(nextMaintenanceDate);
    }

    // Update equipment's last maintenance date
    equipment.lastMaintenance = new Date(maintenanceDate || Date.now());

    // If this was a repair, update status based on type
    if (type === 'repair') {
      if (equipment.status === 'repair' || equipment.status === 'maintenance') {
        equipment.status = 'operational';
      }
    }

    await equipment.save();

    await logActivity(
      session.user.id,
      session.user.email,
      'create_maintenance',
      'maintenance_records',
      record._id.toString(),
      undefined,
      { equipmentId: id, type, description }
    );

    return NextResponse.json(record, { status: 201 });
  } catch (error) {
    console.error('Maintenance POST error:', error);
    return NextResponse.json(
      { error: 'Failed to create maintenance record' },
      { status: 500 }
    );
  }
}
