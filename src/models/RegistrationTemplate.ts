import mongoose, { Schema, Document, Model } from 'mongoose';
import {
  TemplateStatus,
  ConditionOperator,
  IConditionRule,
  IConditionalConfig,
  ITemplateField,
  IThemeConfig,
} from '@/types';

export interface IRegistrationTemplateDocument extends Document {
  orgId?: string;
  eventName: string;
  slug: string;
  description?: string;
  eventDate?: Date;
  status: TemplateStatus;
  version: number;
  fields: ITemplateField[];
  theme: IThemeConfig;
  allowedOrigins?: string[];
  driveFolderId?: string;
  spreadsheetId?: string;
  sheetTabId?: string;
  sheetMapping?: Record<string, string>; // fieldKey -> Sheet column header
  createdBy?: string;
  updatedBy?: string;
  publishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ConditionRuleSchema = new Schema<IConditionRule>(
  {
    fieldKey: { type: String, required: true },
    operator: {
      type: String,
      required: true,
      enum: ['equals', 'notEquals', 'isEmpty', 'isNotEmpty', 'greaterThan', 'lessThan', 'contains'],
    },
    value: { type: Schema.Types.Mixed },
  },
  { _id: false }
);

const ConditionalConfigSchema = new Schema<IConditionalConfig>(
  {
    action: { type: String, required: true, enum: ['show', 'hide'], default: 'show' },
    matchType: { type: String, required: true, enum: ['all', 'any'], default: 'all' },
    rules: { type: [ConditionRuleSchema], default: [] },
  },
  { _id: false }
);

const TemplateFieldSchema = new Schema<ITemplateField>(
  {
    componentKey: { type: String, required: true },
    fieldKey: { type: String, required: true },
    label: { type: String },
    placeholder: { type: String },
    helpText: { type: String },
    required: { type: Boolean },
    order: { type: Number, required: true, default: 0 },
    width: { type: String, enum: ['full', 'half', 'third'], default: 'full' },
    conditionalConfig: { type: ConditionalConfigSchema },
    validationOverride: { type: Schema.Types.Mixed },
  },
  { _id: false }
);

const ThemeConfigSchema = new Schema<IThemeConfig>(
  {
    primaryColor: { type: String, default: '#2563eb' },
    backgroundColor: { type: String, default: '#ffffff' },
    backgroundImageUrl: { type: String },
    bannerImageUrl: { type: String },
    logoUrl: { type: String },
    fontFamily: { type: String, default: 'Inter, sans-serif' },
  },
  { _id: false }
);

const RegistrationTemplateSchema = new Schema<IRegistrationTemplateDocument>(
  {
    orgId: {
      type: String,
      index: true,
    },
    eventName: {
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
    description: {
      type: String,
      trim: true,
    },
    eventDate: {
      type: Date,
    },
    status: {
      type: String,
      enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'],
      default: 'DRAFT',
      index: true,
    },
    version: {
      type: Number,
      default: 1,
    },
    fields: {
      type: [TemplateFieldSchema],
      default: [],
    },
    theme: {
      type: ThemeConfigSchema,
      default: () => ({}),
    },
    allowedOrigins: {
      type: [String],
      default: [],
    },
    driveFolderId: {
      type: String,
    },
    spreadsheetId: {
      type: String,
    },
    sheetTabId: {
      type: String,
      default: 'Registrations',
    },
    sheetMapping: {
      type: Map,
      of: String,
      default: () => new Map(),
    },
    createdBy: {
      type: String,
    },
    updatedBy: {
      type: String,
    },
    publishedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

import { createModelProxy } from '@/lib/db/model-proxy';

const RawRegistrationTemplate: Model<IRegistrationTemplateDocument> =
  mongoose.models.RegistrationTemplate ||
  mongoose.model<IRegistrationTemplateDocument>('RegistrationTemplate', RegistrationTemplateSchema);

export const RegistrationTemplate: Model<IRegistrationTemplateDocument> =
  createModelProxy<IRegistrationTemplateDocument>('registration_templates', RawRegistrationTemplate);

export default RegistrationTemplate;

