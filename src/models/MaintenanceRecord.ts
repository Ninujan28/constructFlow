import mongoose, { Schema, Document, Model } from 'mongoose';
import { MaintenanceType } from '@/types';

export interface IMaintenanceRecordDocument extends Document {
  _id: mongoose.Types.ObjectId;
  equipmentId: mongoose.Types.ObjectId;
  type: MaintenanceType;
  description: string;
  cost?: number;
  performedBy: mongoose.Types.ObjectId;
  maintenanceDate: Date;
  nextMaintenanceDate?: Date;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
}

const MaintenanceRecordSchema = new Schema<IMaintenanceRecordDocument>(
  {
    equipmentId: {
      type: Schema.Types.ObjectId,
      ref: 'Equipment',
      required: [true, 'Equipment ID is required'],
    },
    type: {
      type: String,
      enum: ['routine', 'repair', 'inspection', 'upgrade'],
      required: [true, 'Maintenance type is required'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    cost: {
      type: Number,
      min: [0, 'Cost cannot be negative'],
    },
    performedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    maintenanceDate: {
      type: Date,
      required: [true, 'Maintenance date is required'],
      default: Date.now,
    },
    nextMaintenanceDate: {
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
MaintenanceRecordSchema.index({ equipmentId: 1 });
MaintenanceRecordSchema.index({ performedBy: 1 });
MaintenanceRecordSchema.index({ maintenanceDate: -1 });
MaintenanceRecordSchema.index({ type: 1 });

const MaintenanceRecord: Model<IMaintenanceRecordDocument> =
  mongoose.models.MaintenanceRecord ||
  mongoose.model<IMaintenanceRecordDocument>('MaintenanceRecord', MaintenanceRecordSchema);

export default MaintenanceRecord;
