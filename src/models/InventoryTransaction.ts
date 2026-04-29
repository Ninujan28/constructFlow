import mongoose, { Schema, Document, Model } from 'mongoose';
import { TransactionType } from '@/types';

export interface IInventoryTransactionDocument extends Document {
  _id: mongoose.Types.ObjectId;
  itemId: mongoose.Types.ObjectId;
  type: TransactionType;
  quantity: number;
  previousQuantity: number;
  newQuantity: number;
  reason?: string;
  performedBy: mongoose.Types.ObjectId;
  notes?: string;
  transactionDate: Date;
  createdAt: Date;
}

const InventoryTransactionSchema = new Schema<IInventoryTransactionDocument>(
  {
    itemId: {
      type: Schema.Types.ObjectId,
      ref: 'InventoryItem',
      required: [true, 'Item ID is required'],
    },
    type: {
      type: String,
      enum: ['in', 'out', 'adjustment'],
      required: [true, 'Transaction type is required'],
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
    },
    previousQuantity: {
      type: Number,
      required: true,
    },
    newQuantity: {
      type: Number,
      required: true,
    },
    reason: {
      type: String,
      trim: true,
    },
    performedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
    },
    transactionDate: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
InventoryTransactionSchema.index({ itemId: 1 });
InventoryTransactionSchema.index({ performedBy: 1 });
InventoryTransactionSchema.index({ transactionDate: -1 });
InventoryTransactionSchema.index({ type: 1 });

const InventoryTransaction: Model<IInventoryTransactionDocument> =
  mongoose.models.InventoryTransaction ||
  mongoose.model<IInventoryTransactionDocument>('InventoryTransaction', InventoryTransactionSchema);

export default InventoryTransaction;
