import mongoose, { Schema, Document, Model } from 'mongoose';
import { BorrowAssetType, BorrowStatus } from '@/types';

export interface IBorrowRecordDocument extends Document {
  _id: mongoose.Types.ObjectId;
  assetType: BorrowAssetType;
  inventoryItemId?: mongoose.Types.ObjectId;
  equipmentId?: mongoose.Types.ObjectId;
  borrowerName: string;
  borrowerRollId: string;
  quantity?: number;
  status: BorrowStatus;
  borrowedAt: Date;
  dueAt?: Date;
  returnedAt?: Date;
  notes?: string;
  processedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const BorrowRecordSchema = new Schema<IBorrowRecordDocument>(
  {
    assetType: {
      type: String,
      enum: ['inventory', 'equipment'],
      required: true,
    },
    inventoryItemId: {
      type: Schema.Types.ObjectId,
      ref: 'InventoryItem',
    },
    equipmentId: {
      type: Schema.Types.ObjectId,
      ref: 'Equipment',
    },
    borrowerName: {
      type: String,
      required: [true, 'Borrower name is required'],
      trim: true,
    },
    borrowerRollId: {
      type: String,
      required: [true, 'Borrower ID/Roll number is required'],
      trim: true,
    },
    quantity: {
      type: Number,
      min: [1, 'Quantity must be at least 1'],
    },
    status: {
      type: String,
      enum: ['borrowed', 'returned', 'overdue'],
      default: 'borrowed',
    },
    borrowedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    dueAt: {
      type: Date,
    },
    returnedAt: {
      type: Date,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Notes cannot exceed 1000 characters'],
    },
    processedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

BorrowRecordSchema.pre('save', async function () {
  if (this.assetType === 'inventory') {
    if (!this.inventoryItemId) {
      this.invalidate('inventoryItemId', 'Inventory item is required');
    }
    if (!this.quantity || this.quantity < 1) {
      this.invalidate('quantity', 'Quantity is required for inventory borrowing');
    }
  }

  if (this.assetType === 'equipment' && !this.equipmentId) {
    this.invalidate('equipmentId', 'Equipment is required');
  }
});

BorrowRecordSchema.index({ assetType: 1, status: 1 });
BorrowRecordSchema.index({ borrowerName: 1 });
BorrowRecordSchema.index({ borrowerRollId: 1 });
BorrowRecordSchema.index({ status: 1 });
BorrowRecordSchema.index({ borrowedAt: -1 });
BorrowRecordSchema.index({ dueAt: 1, status: 1 });
BorrowRecordSchema.index({ inventoryItemId: 1 });
BorrowRecordSchema.index({ equipmentId: 1 });

const BorrowRecord: Model<IBorrowRecordDocument> =
  mongoose.models.BorrowRecord ||
  mongoose.model<IBorrowRecordDocument>('BorrowRecord', BorrowRecordSchema);

export default BorrowRecord;
