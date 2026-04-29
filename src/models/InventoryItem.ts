import mongoose, { Schema, Document, Model } from 'mongoose';
import { InventoryStatus, ISupplier } from '@/types';

export interface IInventoryItemDocument extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  categoryId: mongoose.Types.ObjectId;
  sku: string;
  quantityAvailable: number;
  quantityTotal: number;
  unit: string;
  location?: string;
  status: InventoryStatus;
  minimumQuantity: number;
  unitCost?: number;
  suppliers: ISupplier[];
  purchaseDate?: Date;
  warrantyExpiry?: Date;
  lastInventoryCheck?: Date;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const SupplierSchema = new Schema<ISupplier>(
  {
    name: { type: String, required: true },
    contactName: { type: String },
    email: { type: String },
    phone: { type: String },
    address: { type: String },
    price: { type: Number },
    lastPurchaseDate: { type: Date },
  },
  { _id: false }
);

const InventoryItemSchema = new Schema<IInventoryItemDocument>(
  {
    name: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
      maxlength: [200, 'Item name cannot exceed 200 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
    },
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    quantityAvailable: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Quantity cannot be negative'],
    },
    quantityTotal: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Quantity cannot be negative'],
    },
    unit: {
      type: String,
      required: [true, 'Unit is required'],
      trim: true,
      default: 'pcs',
    },
    location: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ['available', 'low_stock', 'out_of_stock', 'discontinued'],
      default: 'available',
    },
    minimumQuantity: {
      type: Number,
      default: 5,
      min: [0, 'Minimum quantity cannot be negative'],
    },
    unitCost: {
      type: Number,
      min: [0, 'Unit cost cannot be negative'],
    },
    suppliers: [SupplierSchema],
    purchaseDate: {
      type: Date,
    },
    warrantyExpiry: {
      type: Date,
    },
    lastInventoryCheck: {
      type: Date,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Update status based on quantity before saving
InventoryItemSchema.pre('save', function () {
  if (this.quantityAvailable === 0) {
    this.status = 'out_of_stock';
  } else if (this.quantityAvailable <= this.minimumQuantity) {
    this.status = 'low_stock';
  } else if (this.status !== 'discontinued') {
    this.status = 'available';
  }
});

// Indexes
InventoryItemSchema.index({ sku: 1 });
InventoryItemSchema.index({ categoryId: 1 });
InventoryItemSchema.index({ status: 1 });
InventoryItemSchema.index({ createdBy: 1 });
InventoryItemSchema.index({ name: 'text', description: 'text', sku: 'text' });

const InventoryItem: Model<IInventoryItemDocument> =
  mongoose.models.InventoryItem || mongoose.model<IInventoryItemDocument>('InventoryItem', InventoryItemSchema);

export default InventoryItem;
