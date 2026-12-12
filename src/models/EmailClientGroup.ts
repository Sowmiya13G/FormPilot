import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IEmailClientGroupDocument extends Document {
  orgId?: string;
  clientName: string;
  description?: string;
  toEmails: string[];
  ccEmails: string[];
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const EmailClientGroupSchema = new Schema<IEmailClientGroupDocument>(
  {
    orgId: {
      type: String,
      index: true,
    },
    clientName: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    toEmails: {
      type: [String],
      required: true,
      default: [],
    },
    ccEmails: {
      type: [String],
      default: [],
    },
    createdBy: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

EmailClientGroupSchema.index({ orgId: 1, clientName: 1 });

export const EmailClientGroup: Model<IEmailClientGroupDocument> =
  mongoose.models.EmailClientGroup ||
  mongoose.model<IEmailClientGroupDocument>('EmailClientGroup', EmailClientGroupSchema);

export default EmailClientGroup;
