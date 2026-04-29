import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import dbConnect from '@/lib/db';
import Category from '@/models/Category';
import InventoryItem from '@/models/InventoryItem';
import Equipment from '@/models/Equipment';
import { logActivity } from '@/models/ActivityLog';
import { hasPermission, slugify } from '@/lib/utils';

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/categories/[id] - Get single category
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

    const category = await Category.findById(id)
      .populate('parentId', 'name slug')
      .populate('createdBy', 'firstName lastName email')
      .lean();

    if (!category) {
      return NextResponse.json(
        { error: 'Category not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(category);
  } catch (error) {
    console.error('Category GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch category' },
      { status: 500 }
    );
  }
}

// PUT /api/categories/[id] - Update category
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

    const category = await Category.findById(id);

    if (!category) {
      return NextResponse.json(
        { error: 'Category not found' },
        { status: 404 }
      );
    }

    const oldValues = {
      name: category.name,
      description: category.description,
    };

    // Update slug if name changed
    if (body.name && body.name !== category.name) {
      let newSlug = slugify(body.name);
      const existingSlug = await Category.findOne({ slug: newSlug, _id: { $ne: id } });
      if (existingSlug) {
        newSlug = `${newSlug}-${Date.now()}`;
      }
      body.slug = newSlug;
    }

    const allowedFields = ['name', 'slug', 'description', 'colorHex', 'isActive'] as const;
    allowedFields.forEach((field) => {
      if (body[field] !== undefined) {
        (category as unknown as Record<string, unknown>)[field] = body[field];
      }
    });

    await category.save();

    await logActivity(
      session.user.id,
      session.user.email,
      'update_category',
      'categories',
      id,
      oldValues,
      body
    );

    return NextResponse.json(category);
  } catch (error) {
    console.error('Category PUT error:', error);
    return NextResponse.json(
      { error: 'Failed to update category' },
      { status: 500 }
    );
  }
}

// DELETE /api/categories/[id] - Delete category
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

    const category = await Category.findById(id);

    if (!category) {
      return NextResponse.json(
        { error: 'Category not found' },
        { status: 404 }
      );
    }

    // Check if category is in use
    const [inventoryCount, equipmentCount, childCount] = await Promise.all([
      InventoryItem.countDocuments({ categoryId: id }),
      Equipment.countDocuments({ categoryId: id }),
      Category.countDocuments({ parentId: id }),
    ]);

    if (inventoryCount > 0 || equipmentCount > 0) {
      return NextResponse.json(
        { error: `Category is in use by ${inventoryCount + equipmentCount} items. Please reassign them first.` },
        { status: 400 }
      );
    }

    if (childCount > 0) {
      return NextResponse.json(
        { error: `Category has ${childCount} child categories. Please remove or reassign them first.` },
        { status: 400 }
      );
    }

    const categoryData = { name: category.name, slug: category.slug };

    await Category.findByIdAndDelete(id);

    await logActivity(
      session.user.id,
      session.user.email,
      'delete_category',
      'categories',
      id,
      categoryData,
      undefined
    );

    return NextResponse.json({ message: 'Category deleted successfully' });
  } catch (error) {
    console.error('Category DELETE error:', error);
    return NextResponse.json(
      { error: 'Failed to delete category' },
      { status: 500 }
    );
  }
}
