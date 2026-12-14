export type Role = 'ADMIN' | 'EDITOR' | 'VIEWER';

export interface IUser {
  _id: string;
  email: string;
  name: string;
  image?: string;
  role: Role;
  active: boolean;
  authProvider: string;
  providerSubject?: string;
  lastLoginAt?: Date;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  image?: string;
  role: Role;
  /** Active organization for this session, when resolved. */
  orgId?: string;
}

export interface IOrganization {
  _id: string;
  name: string;
  slug: string;
  active: boolean;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IMembership {
  _id: string;
  userId: string;
  orgId: string;
  role: Role;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type ComponentFieldType =
  | 'text'
  | 'email'
  | 'tel'
  | 'number'
  | 'date'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'checkbox-group'
  | 'textarea'
  | 'file'
  | 'hidden'
  | 'section'
  | 'info'
  | 'repeatable';

export type ComponentCategory =
  | 'Personal Details'
  | 'Travel & Stay'
  | 'ID & Verification'
  | 'Family & Kids'
  | 'Custom';

export interface ISelectOption {
  label: string;
  value: string;
}

export interface IValidationConfig {
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  patternMessage?: string;
  minValue?: number;
  maxValue?: number;
  maxFileSize?: number;
  allowedFileTypes?: string[];
}

export interface IComponent {
  _id: string;
  orgId?: string;
  key: string;
  label: string;
  description?: string;
  type: ComponentFieldType;
  category: ComponentCategory;
  placeholder?: string;
  helpText?: string;
  defaultValue?: unknown;
  defaultRequired: boolean;
  options?: ISelectOption[];
  validationConfig?: IValidationConfig;
  active: boolean;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export type TemplateStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export type ConditionOperator =
  | 'equals'
  | 'notEquals'
  | 'isEmpty'
  | 'isNotEmpty'
  | 'greaterThan'
  | 'lessThan'
  | 'contains';

export interface IConditionRule {
  fieldKey: string;
  operator: ConditionOperator;
  value?: unknown;
}

export interface IConditionalConfig {
  action: 'show' | 'hide';
  matchType: 'all' | 'any';
  rules: IConditionRule[];
}

export interface ITemplateField {
  componentKey: string;
  fieldKey: string;
  label?: string;
  placeholder?: string;
  helpText?: string;
  required?: boolean;
  order: number;
  width?: 'full' | 'half' | 'third';
  conditionalConfig?: IConditionalConfig;
  validationOverride?: Record<string, unknown>;
}

export interface IThemeConfig {
  primaryColor?: string;
  backgroundColor?: string;
  backgroundImageUrl?: string;
  bannerImageUrl?: string;
  logoUrl?: string;
  fontFamily?: string;
}

export interface IRegistrationTemplate {
  _id: string;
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
  sheetMapping?: Record<string, string>;
  qrGenerationNeeded?: boolean;
  createdBy?: string;
  updatedBy?: string;
  publishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type RegistrationStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED';
export type SyncStatus = 'PENDING' | 'SYNCED' | 'FAILED' | 'SKIPPED';
export type AttendanceStatus = 'NOT_CHECKED_IN' | 'CHECKED_IN';

export interface IRegistrationEventSummary {
  key: string;
  templateId?: string;
  eventName: string;
  slug?: string;
  eventDate?: string;
  templateStatus?: TemplateStatus;
  registrationCount: number;
  pendingCount: number;
  confirmedCount: number;
  rejectedCount: number;
  totalTickets: number;
  latestRegistrationAt: string;
  isCompleted: boolean;
}

export interface ITicketSummary {
  employeeTickets: number;
  spouseTickets: number;
  kidsTickets: number;
  kidsAbove75cm: number;
  kidsBelow75cm: number;
  totalTickets: number;
}

export interface IRegistrationFile {
  fieldKey: string;
  originalFilename: string;
  mimeType: string;
  size: number;
  driveFileId?: string;
  driveViewUrl?: string;
}

export interface IIntegrationError {
  service: 'SHEETS' | 'DRIVE' | 'SYSTEM';
  error: string;
  timestamp: Date;
}

export type CampaignStatus =
  | 'DRAFT'
  | 'QUEUED'
  | 'SENDING'
  | 'SENT'
  | 'PARTIALLY_SENT'
  | 'FAILED';

export interface IEmailClientGroup {
  _id: string;
  orgId?: string;
  clientName: string;
  description?: string;
  toEmails: string[];
  ccEmails: string[];
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IEmailCampaign {
  _id: string;
  orgId?: string;
  subject: string;
  body: string;
  bannerImageUrl?: string;
  registrationUrl: string;
  fallbackText?: string;
  recipients: string[];
  ccRecipients?: string[];
  clientGroupId?: string;
  clientName?: string;
  signatureHtml?: string;
  sender?: string;
  status: CampaignStatus;
  sentCount: number;
  failedCount: number;
  providerMessageIds: string[];
  errorDetails: Array<{
    recipient: string;
    error: string;
    timestamp: Date;
  }>;
  sentAt?: Date;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type IntegrationProvider = 'GOOGLE_WORKSPACE' | 'SMTP';
export type IntegrationStatus = 'CONNECTED' | 'DISCONNECTED' | 'ERROR';

export interface IEncryptedTokens {
  accessToken?: string;
  refreshToken?: string;
  idToken?: string;
  tokenType?: string;
  expiryDate?: number;
}

export interface IIntegration {
  _id: string;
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

export interface IRegistration {
  _id: string;
  orgId?: string;
  registrationId: string;
  templateId: string;
  templateVersion: number;
  eventName: string;
  data: Record<string, unknown>;
  files?: IRegistrationFile[];
  ticketSummary: ITicketSummary;
  status: RegistrationStatus;
  qrCode?: string;
  attendanceStatus?: AttendanceStatus;
  checkedInAt?: Date;
  checkedInBy?: string;
  idempotencyKey: string;
  sheetsSyncStatus: 'PENDING' | 'SYNCED' | 'FAILED';
  driveSyncStatus: 'PENDING' | 'SYNCED' | 'FAILED' | 'SKIPPED';
  integrationErrors?: IIntegrationError[];
  sourceOrigin?: string;
  ipAddress?: string;
  createdAt: Date;
  updatedAt: Date;
}
