import mongoose, { Schema, Document, Model } from 'mongoose';
import { IntegrationProvider, IntegrationStatus, IEncryptedTokens } from '@/types';

export interface IIntegrationDocument extends Document {
  orgId?: string;
  provider: IntegrationProvider;
  ownerEmail?: string;
  encryptedTokens: IEncryptedTokens;
  scopes: string[];
  status: IntegrationStatus;
  lastTestedAt?: Date;
  lastTestResult?: {
    success: boolean;
    message?: string;
    services?: {
      drive?: boolean;
      sheets?: boolean;
      gmail?: boolean;
    };
  };
  config: {
    rootDriveFolderId?: string;
    defaultSpreadsheetId?: string;
    defaultSenderEmail?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const IntegrationSchema = new Schema<IIntegrationDocument>(
  {
    orgId: {
      type: String,
      index: true,
    },
    provider: {
      type: String,
      required: true,
      index: true,
      enum: ['GOOGLE_WORKSPACE', 'SMTP'],
      default: 'GOOGLE_WORKSPACE',
    },
    ownerEmail: {
      type: String,
      trim: true,
      lowercase: true,
    },
    encryptedTokens: {
      accessToken: { type: String },
      refreshToken: { type: String },
      idToken: { type: String },
      tokenType: { type: String, default: 'Bearer' },
      expiryDate: { type: Number },
    },
    scopes: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['CONNECTED', 'DISCONNECTED', 'ERROR'],
      default: 'DISCONNECTED',
      index: true,
    },
    lastTestedAt: {
      type: Date,
    },
    lastTestResult: {
      success: { type: Boolean },
      message: { type: String },
      services: {
        drive: { type: Boolean },
        sheets: { type: Boolean },
        gmail: { type: Boolean },
      },
    },
    config: {
      rootDriveFolderId: { type: String, trim: true },
      defaultSpreadsheetId: { type: String, trim: true },
      defaultSenderEmail: { type: String, trim: true },
    },
  },
  {
    timestamps: true,
  }
);

IntegrationSchema.index({ orgId: 1, provider: 1 }, { unique: true });

import { createModelProxy } from '@/lib/db/model-proxy';

const RawIntegration: Model<IIntegrationDocument> =
  mongoose.models.Integration ||
  mongoose.model<IIntegrationDocument>('Integration', IntegrationSchema);

export const Integration: Model<IIntegrationDocument> =
  createModelProxy<IIntegrationDocument>('integrations', RawIntegration);

export default Integration;

