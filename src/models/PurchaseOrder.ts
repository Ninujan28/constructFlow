import mongoose, { Schema, Document, Model } from 'mongoose';
import { PurchaseOrderStatus, IPurchaseOrderItem } from '@/types';
import { generatePONumber } from '@/lib/utils';

export interface IPurchaseOrderDocument extends Document {
  _id: mongoose.Types.ObjectId;
  poNumber: string;
  supplierName: string;
  supplierContact?: string;
  items: IPurchaseOrderItem[];
  status: PurchaseOrderStatus;
  totalAmount: number;
  requestedBy: mongoose.Types.ObjectId;
  approvedBy?: mongoose.Types.ObjectId;
  orderDate?: Date;
  expectedDelivery?: Date;
  receivedDate?: Date;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const PurchaseOrderItemSchema = new Schema<IPurchaseOrderItem>(
  {
    inventoryItemId: {
      type: Schema.Types.ObjectId,
      ref: 'InventoryItem',
      required: false,
    },
    itemName: {
      type: String,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1'],
    },
    unitPrice: {
      type: Number,
      required: true,
      min: [0, 'Unit price cannot be negative'],
    },
    totalPrice: {
      type: Number,
      required: true,
    },
  },
  { _id: false }
);

const PurchaseOrderSchema = new Schema<IPurchaseOrderDocument>(
  {
    poNumber: {
      type: String,
      unique: true,
      required: true,
    },
    supplierName: {
      type: String,
      required: [true, 'Supplier name is required'],
      trim: true,
    },
    supplierContact: {
      type: String,
      trim: true,
    },
    items: {
      type: [PurchaseOrderItemSchema],
      required: true,
      validate: {
        validator: function (v: IPurchaseOrderItem[]) {
          return v && v.length > 0;
        },
        message: 'Purchase order must have at least one item',
      },
    },
    status: {
      type: String,
      enum: ['draft', 'submitted', 'approved', 'ordered', 'received', 'cancelled'],
      default: 'draft',
    },
    totalAmount: {
      type: Number,
      required: true,
      min: [0, 'Total amount cannot be negative'],
    },
    requestedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    orderDate: {
      type: Date,
    },
    expectedDelivery: {
      type: Date,
    },
    receivedDate: {
      type: Date,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Notes cannot exceed 1000 characters'],
    },
  },
  {
    timestamps: true,
  }
);

// Generate PO number before validation
PurchaseOrderSchema.pre('validate', function () {
  if (!this.poNumber) {
    this.poNumber = generatePONumber();
  }
});

// Indexes
PurchaseOrderSchema.index({ poNumber: 1 });
PurchaseOrderSchema.index({ status: 1 });
PurchaseOrderSchema.index({ requestedBy: 1 });
PurchaseOrderSchema.index({ createdAt: -1 });

const PurchaseOrder: Model<IPurchaseOrderDocument> =
  mongoose.models.PurchaseOrder || mongoose.model<IPurchaseOrderDocument>('PurchaseOrder', PurchaseOrderSchema);

export default PurchaseOrder;
