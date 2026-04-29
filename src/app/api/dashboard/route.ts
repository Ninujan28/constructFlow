import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import dbConnect from '@/lib/db';
import InventoryItem from '@/models/InventoryItem';
import Equipment from '@/models/Equipment';
import User from '@/models/User';
import PurchaseOrder from '@/models/PurchaseOrder';
import ActivityLog from '@/models/ActivityLog';
import BorrowRecord from '@/models/BorrowRecord';

export async function GET() {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await dbConnect();

    // Get inventory stats
    const inventoryStats = await InventoryItem.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          lowStock: {
            $sum: { $cond: [{ $eq: ['$status', 'low_stock'] }, 1, 0] },
          },
          outOfStock: {
            $sum: { $cond: [{ $eq: ['$status', 'out_of_stock'] }, 1, 0] },
          },
          totalValue: {
            $sum: { $multiply: ['$quantityAvailable', { $ifNull: ['$unitCost', 0] }] },
          },
        },
      },
    ]);

    // Get equipment stats
    const equipmentStats = await Equipment.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          operational: {
            $sum: { $cond: [{ $eq: ['$status', 'operational'] }, 1, 0] },
          },
          repair: {
            $sum: { $cond: [{ $eq: ['$status', 'repair'] }, 1, 0] },
          },
        },
      },
    ]);

    // Get maintenance due count
    const maintenanceDueCount = await Equipment.countDocuments({
      nextMaintenance: { $lte: new Date() },
      status: { $ne: 'retired' },
    });

    // Get user stats
    const userStats = await User.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          active: {
            $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] },
          },
        },
      },
    ]);

    // Get purchase order stats
    const purchaseStats = await PurchaseOrder.aggregate([
      {
        $facet: {
          pending: [
            { $match: { status: { $in: ['draft', 'submitted', 'approved', 'ordered'] } } },
            { $count: 'count' },
          ],
          thisMonth: [
            {
              $match: {
                createdAt: {
                  $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
                },
              },
            },
            { $count: 'count' },
          ],
        },
      },
    ]);

    // Get borrowing stats
    const borrowingStats = await BorrowRecord.aggregate([
      {
        $group: {
          _id: null,
          active: { $sum: { $cond: [{ $eq: ['$status', 'borrowed'] }, 1, 0] } },
          overdue: { $sum: { $cond: [{ $eq: ['$status', 'overdue'] }, 1, 0] } },
          total: { $sum: 1 },
        },
      },
    ]);

    // Get recent activity
    const recentActivity = await ActivityLog.find()
      .sort({ timestamp: -1 })
      .limit(10)
      .lean();

    // Get low stock items
    const lowStockItems = await InventoryItem.find({
      status: { $in: ['low_stock', 'out_of_stock'] },
    })
      .select('name sku quantityAvailable minimumQuantity')
      .limit(5)
      .lean();

    // Get equipment due for maintenance
    const maintenanceDue = await Equipment.find({
      nextMaintenance: { $lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) }, // Due within 7 days
      status: { $ne: 'retired' },
    })
      .select('name nextMaintenance')
      .limit(5)
      .lean();

    // Get overdue borrowings
    const overdueBorrowings = await BorrowRecord.find({
      status: 'overdue',
    })
      .populate('inventoryItemId', 'name')
      .populate('equipmentId', 'name')
      .sort({ dueAt: 1 })
      .limit(5)
      .lean();

    const inventory = inventoryStats[0] || { total: 0, lowStock: 0, outOfStock: 0, totalValue: 0 };
    const equipment = equipmentStats[0] || { total: 0, operational: 0, repair: 0 };
    const users = userStats[0] || { total: 0, active: 0 };
    const borrowings = borrowingStats[0] || { active: 0, overdue: 0, total: 0 };

    return NextResponse.json({
      inventory: {
        total: inventory.total,
        lowStock: inventory.lowStock,
        outOfStock: inventory.outOfStock,
        totalValue: inventory.totalValue,
      },
      equipment: {
        total: equipment.total,
        operational: equipment.operational,
        maintenanceDue: maintenanceDueCount,
        repair: equipment.repair,
      },
      users: {
        total: users.total,
        active: users.active,
      },
      purchases: {
        pending: purchaseStats[0]?.pending[0]?.count || 0,
        thisMonth: purchaseStats[0]?.thisMonth[0]?.count || 0,
      },
      borrowings: {
        active: borrowings.active,
        overdue: borrowings.overdue,
        total: borrowings.total,
      },
      recentActivity,
      lowStockItems,
      maintenanceDue,
      overdueBorrowings,
    });
  } catch (error) {
    console.error('Dashboard API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch dashboard data' },
      { status: 500 }
    );
  }
}
