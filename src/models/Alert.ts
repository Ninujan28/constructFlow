import mongoose, { Schema, Document, Model } from 'mongoose';
import { AlertType, UserRole } from '@/types';

export interface IAlertDocument extends Document {
  _id: mongoose.Types.ObjectId;
  title: string;
  message: string;
  type: AlertType;
  targetRole?: UserRole;
  targetUser?: mongoose.Types.ObjectId;
  isRead: boolean;
  expiresAt?: Date;
  createdAt: Date;
}

const AlertSchema = new Schema<IAlertDocument>(
  {
    title: {
      type: String,
      required: [true, 'Alert title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    message: {
      type: String,
      required: [true, 'Alert message is required'],
      trim: true,
      maxlength: [1000, 'Message cannot exceed 1000 characters'],
    },
    type: {
      type: String,
      enum: ['info', 'warning', 'error', 'success'],
      default: 'info',
    },
    targetRole: {
      type: String,
      enum: ['superadmin', 'admin'],
    },
    targetUser: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    expiresAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// TTL index for automatic expiration
AlertSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Indexes
AlertSchema.index({ targetRole: 1 });
AlertSchema.index({ targetUser: 1 });
AlertSchema.index({ isRead: 1 });
AlertSchema.index({ type: 1 });
AlertSchema.index({ createdAt: -1 });

const Alert: Model<IAlertDocument> =
  mongoose.models.Alert || mongoose.model<IAlertDocument>('Alert', AlertSchema);

export default Alert;
