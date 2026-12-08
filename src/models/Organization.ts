import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IOrganizationDocument extends Document {
  name: string;
  slug: string;
  active: boolean;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const OrganizationSchema = new Schema<IOrganizationDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    active: {
      type: Boolean,
      default: true,
      index: true,
    },
    createdBy: {
      type: String,
      default: 'system',
    },
  },
  {
    timestamps: true,
  }
);

import { createModelProxy } from '@/lib/db/model-proxy';

const RawOrganization: Model<IOrganizationDocument> =
  mongoose.models.Organization ||
  mongoose.model<IOrganizationDocument>('Organization', OrganizationSchema);

export const Organization: Model<IOrganizationDocument> =
  createModelProxy<IOrganizationDocument>('organizations', RawOrganization);

export default Organization;
