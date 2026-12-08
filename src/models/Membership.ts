import mongoose, { Schema, Document, Model } from 'mongoose';
import { Role } from '@/types';

export interface IMembershipDocument extends Document {
  userId: string;
  orgId: string;
  role: Role;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const MembershipSchema = new Schema<IMembershipDocument>(
  {
    userId: {
      type: String,
      required: true,
      index: true,
    },
    orgId: {
      type: String,
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ['ADMIN', 'EDITOR', 'VIEWER'],
      default: 'VIEWER',
      required: true,
    },
    active: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

MembershipSchema.index({ userId: 1, orgId: 1 }, { unique: true });

import { createModelProxy } from '@/lib/db/model-proxy';

const RawMembership: Model<IMembershipDocument> =
  mongoose.models.Membership ||
  mongoose.model<IMembershipDocument>('Membership', MembershipSchema);

export const Membership: Model<IMembershipDocument> =
  createModelProxy<IMembershipDocument>('memberships', RawMembership);

export default Membership;
