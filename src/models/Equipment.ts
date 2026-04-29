import mongoose, { Schema, Document, Model } from 'mongoose';
import { EquipmentStatus } from '@/types';

export interface IEquipmentDocument extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  serialNumber?: string;
  modelName?: string;
  manufacturer?: string;
  categoryId?: mongoose.Types.ObjectId;
  status: EquipmentStatus;
  location?: string;
  purchaseDate?: Date;
  purchaseCost?: number;
  warrantyExpiry?: Date;
  lastMaintenance?: Date;
  nextMaintenance?: Date;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const EquipmentSchema = new Schema<IEquipmentDocument>(
  {
    name: {
      type: String,
      required: [true, 'Equipment name is required'],
      trim: true,
      maxlength: [200, 'Equipment name cannot exceed 200 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    serialNumber: {
      type: String,
      sparse: true,
      unique: true,
      trim: true,
    },
    modelName: {
      type: String,
      trim: true,
    },
    manufacturer: {
      type: String,
      trim: true,
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
    },
    status: {
      type: String,
      enum: ['operational', 'maintenance', 'repair', 'retired', 'borrowed'],
      default: 'operational',
    },
    location: {
      type: String,
      trim: true,
    },
    purchaseDate: {
      type: Date,
    },
    purchaseCost: {
      type: Number,
      min: [0, 'Purchase cost cannot be negative'],
    },
    warrantyExpiry: {
      type: Date,
    },
    lastMaintenance: {
      type: Date,
    },
    nextMaintenance: {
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

// Indexes
EquipmentSchema.index({ serialNumber: 1 });
EquipmentSchema.index({ status: 1 });
EquipmentSchema.index({ createdBy: 1 });
EquipmentSchema.index({ nextMaintenance: 1 });
EquipmentSchema.index({ name: 'text', description: 'text', serialNumber: 'text' });

const Equipment: Model<IEquipmentDocument> =
  mongoose.models.Equipment || mongoose.model<IEquipmentDocument>('Equipment', EquipmentSchema);

export default Equipment;
