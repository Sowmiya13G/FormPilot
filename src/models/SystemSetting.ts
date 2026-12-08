import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ISystemSettingDocument extends Document {
  orgId?: string;
  key: string;
  value: unknown;
  description?: string;
  isSecret?: boolean;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const SystemSettingSchema = new Schema<ISystemSettingDocument>(
  {
    orgId: {
      type: String,
      index: true,
    },
    key: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    value: {
      type: Schema.Types.Mixed,
      required: true,
    },
    description: {
      type: String,
      trim: true,
    },
    isSecret: {
      type: Boolean,
      default: false,
    },
    updatedBy: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

SystemSettingSchema.index({ orgId: 1, key: 1 }, { unique: true });

import { createModelProxy } from '@/lib/db/model-proxy';

const RawSystemSetting: Model<ISystemSettingDocument> =
  mongoose.models.SystemSetting ||
  mongoose.model<ISystemSettingDocument>('SystemSetting', SystemSettingSchema);

export const SystemSetting: Model<ISystemSettingDocument> =
  createModelProxy<ISystemSettingDocument>('system_settings', RawSystemSetting);

export default SystemSetting;

