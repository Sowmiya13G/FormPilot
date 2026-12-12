/**
 * Seeds rich mock data into ./data/*.json for local development.
 *
 * Usage:
 *   npm run seed:mock          # only fills empty mock collections
 *   npm run seed:mock -- --force  # overwrite registrations/campaigns/audit logs
 *
 * Components, templates, integrations and system settings are left untouched.
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { hashPassword } from '../src/lib/auth/password';

dotenv.config({ path: '.env.local' });
dotenv.config();

const DATA_DIR = path.join(process.cwd(), 'data');
const FORCE = process.argv.includes('--force');

const DEFAULT_ORG_SLUG = 'wonderla';
const DEFAULT_ORG_NAME = 'Wonderla';

type JsonRecord = Record<string, unknown>;

interface Organization {
  _id: string;
  name: string;
  slug: string;
  active: boolean;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

interface User {
  _id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'EDITOR' | 'VIEWER';
  active: boolean;
  authProvider: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

interface Membership {
  _id: string;
  userId: string;
  orgId: string;
  role: User['role'];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

interface Kid {
  childName: string;
  age: number;
  heightEligibility: 'ABOVE 75 CM' | 'BELOW 75 CM';
  ticketRequired: 'Yes' | 'No';
}

interface RegistrationData {
  name: string;
  companyName: string;
  designation: string;
  email: string;
  mobileNumber: string;
  cabReq: 'Yes' | 'No';
  address?: string;
  spouseName?: string;
  employeeTicket: 'Yes' | 'No';
  spouseTicket: 'Yes' | 'No';
  kids?: Kid[];
  kidsCount?: string;
  kidsDetails?: Kid[];
}

interface TicketSummary {
  employeeTickets: number;
  spouseTickets: number;
  kidsTickets: number;
  kidsAbove75cm: number;
  kidsBelow75cm: number;
  totalTickets: number;
}

interface RegistrationFile {
  fieldKey: string;
  originalFilename: string;
  mimeType: string;
  size: number;
  driveFileId?: string;
  driveViewUrl?: string;
}

interface Registration {
  _id: string;
  orgId: string;
  registrationId: string;
  templateId: string;
  templateVersion: number;
  eventName: string;
  data: RegistrationData;
  files: RegistrationFile[];
  ticketSummary: TicketSummary;
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED';
  idempotencyKey: string;
  sheetsSyncStatus: 'PENDING' | 'SYNCED' | 'FAILED';
  driveSyncStatus: 'PENDING' | 'SYNCED' | 'FAILED' | 'SKIPPED';
  integrationErrors: Array<{ service: 'SHEETS' | 'DRIVE' | 'SYSTEM'; error: string; timestamp: string }>;
  sourceOrigin?: string;
  ipAddress?: string;
  createdAt: string;
  updatedAt: string;
}

interface EmailCampaign {
  _id: string;
  orgId: string;
  subject: string;
  body: string;
  bannerImageUrl?: string;
  registrationUrl: string;
  recipients: string[];
  sender: string;
  status: 'DRAFT' | 'QUEUED' | 'SENDING' | 'SENT' | 'PARTIALLY_SENT' | 'FAILED';
  sentCount: number;
  failedCount: number;
  providerMessageIds: string[];
  errorDetails: Array<{ recipient: string; error: string; timestamp: string }>;
  sentAt?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

interface AuditLog {
  _id: string;
  orgId: string;
  actor: string;
  action: string;
  resourceType: string;
  resourceId: string;
  beforeSummary?: JsonRecord;
  afterSummary?: JsonRecord;
  timestamp: string;
  ipAddress?: string;
  userAgent?: string;
}

function oid(): string {
  return crypto.randomBytes(12).toString('hex');
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readCollection<T>(name: string): T[] {
  const filePath = path.join(DATA_DIR, `${name}.json`);
  if (!fs.existsSync(filePath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeCollection(name: string, items: unknown[]): void {
  const filePath = path.join(DATA_DIR, `${name}.json`);
  fs.writeFileSync(filePath, JSON.stringify(items, null, 2), 'utf-8');
}

function daysAgo(days: number, hours = 10, minutes = 15): string {
  const date = new Date(Date.UTC(2026, 11, 11, hours, minutes, 0));
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString();
}

function calculateTickets(data: RegistrationData): TicketSummary {
  const employeeTickets = data.employeeTicket === 'Yes' ? 1 : 0;
  const hasSpouse = Boolean(data.spouseName && data.spouseName.trim().length > 0);
  const spouseTickets = hasSpouse && data.spouseTicket === 'Yes' ? 1 : 0;

  let kidsTickets = 0;
  let kidsAbove75cm = 0;
  let kidsBelow75cm = 0;

  for (const kid of (data.kids || []).slice(0, 3)) {
    if (kid.ticketRequired === 'Yes') kidsTickets += 1;
    if (kid.heightEligibility === 'ABOVE 75 CM') kidsAbove75cm += 1;
    if (kid.heightEligibility === 'BELOW 75 CM') kidsBelow75cm += 1;
  }

  return {
    employeeTickets,
    spouseTickets,
    kidsTickets,
    kidsAbove75cm,
    kidsBelow75cm,
    totalTickets: employeeTickets + spouseTickets + kidsTickets,
  };
}

function makeFile(
  fieldKey: 'employeeIdCard' | 'spouseIdCard',
  slug: string,
  registrationId: string,
  driveSynced: boolean
): RegistrationFile {
  const isPdf = fieldKey === 'employeeIdCard';
  const file: RegistrationFile = {
    fieldKey,
    originalFilename: isPdf ? 'employee_id_card.pdf' : 'spouse_id_card.jpg',
    mimeType: isPdf ? 'application/pdf' : 'image/jpeg',
    size: isPdf ? 284_512 : 412_876,
  };
  if (driveSynced) {
    const driveFileId = `mock-drive-${slug}-${fieldKey}-${registrationId.slice(-4)}`;
    file.driveFileId = driveFileId;
    file.driveViewUrl = `https://drive.google.com/file/d/${driveFileId}/view`;
  }
  return file;
}

function buildRegistration(
  orgId: string,
  templateId: string,
  eventName: string,
  slug: string,
  spec: {
    registrationId: string;
    idempotencyKey: string;
    daysAgo: number;
    hour?: number;
    status: Registration['status'];
    sheets: Registration['sheetsSyncStatus'];
    drive: Registration['driveSyncStatus'];
    employeeFile: boolean;
    spouseFile: boolean;
    data: RegistrationData;
    integrationErrors?: Registration['integrationErrors'];
    sourceOrigin?: string;
    ipAddress?: string;
  }
): Registration {
  const createdAt = daysAgo(spec.daysAgo, spec.hour ?? 10, 15);
  const driveSynced = spec.drive === 'SYNCED';
  const files: RegistrationFile[] = [];

  if (spec.employeeFile) {
    files.push(makeFile('employeeIdCard', slug, spec.registrationId, driveSynced));
  }
  if (spec.spouseFile) {
    files.push(makeFile('spouseIdCard', slug, spec.registrationId, driveSynced));
  }

  const kids = spec.data.kids || [];

  return {
    _id: oid(),
    orgId,
    registrationId: spec.registrationId,
    templateId,
    templateVersion: 1,
    eventName,
    data: {
      ...spec.data,
      ...(kids.length > 0
        ? { kids, kidsDetails: kids, kidsCount: String(kids.length) }
        : {}),
    },
    files,
    ticketSummary: calculateTickets(spec.data),
    status: spec.status,
    idempotencyKey: spec.idempotencyKey,
    sheetsSyncStatus: spec.sheets,
    driveSyncStatus: spec.drive,
    integrationErrors: spec.integrationErrors || [],
    sourceOrigin: spec.sourceOrigin || 'https://vibrationevents.in',
    ipAddress: spec.ipAddress || '103.45.67.89',
    createdAt,
    updatedAt: createdAt,
  };
}

function ensureOrganization(): Organization {
  const organizations = readCollection<Organization>('organizations');
  let org = organizations.find((item) => item.slug === DEFAULT_ORG_SLUG);
  const timestamp = daysAgo(30);

  if (!org) {
    org = {
      _id: oid(),
      name: DEFAULT_ORG_NAME,
      slug: DEFAULT_ORG_SLUG,
      active: true,
      createdBy: 'system-seed',
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    organizations.push(org);
    writeCollection('organizations', organizations);
    console.log(`+ organization created (${org.name})`);
  } else {
    console.log(`= organization exists (${org.name})`);
  }

  return org;
}

async function ensureUsers(): Promise<User[]> {
  const users = readCollection<User & { passwordHash?: string }>('users');
  const desired: Array<Pick<User, 'email' | 'name' | 'role'>> = [
    { email: 'admin@formpilot.com', name: 'admin', role: 'ADMIN' },
    { email: 'owner@wonderla.com', name: 'owner', role: 'ADMIN' },
    { email: 'editor@wonderla.com', name: 'Nikhil Menon', role: 'EDITOR' },
    { email: 'viewer@wonderla.com', name: 'Ritu Kapoor', role: 'VIEWER' },
  ];
  const timestamp = daysAgo(25);
  const seedPassword = process.env.SEED_USER_PASSWORD || 'Admin@123';
  let passwordHash: string | null = null;
  let changed = false;

  const getPasswordHash = async (): Promise<string> => {
    if (!passwordHash) passwordHash = await hashPassword(seedPassword);
    return passwordHash;
  };

  for (const entry of desired) {
    const existing = users.find(
      (user) => user.email.toLowerCase() === entry.email.toLowerCase()
    );

    if (existing) {
      if (!existing.passwordHash) {
        existing.passwordHash = await getPasswordHash();
        existing.updatedAt = timestamp;
        changed = true;
        console.log(`~ password set (${existing.email})`);
      } else {
        console.log(`= user exists (${existing.email})`);
      }
      continue;
    }

    users.push({
      _id: oid(),
      email: entry.email,
      name: entry.name,
      role: entry.role,
      active: true,
      authProvider: 'credentials',
      passwordHash: await getPasswordHash(),
      createdBy: 'system-seed',
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    changed = true;
    console.log(`+ user created (${entry.email}, ${entry.role})`);
  }

  if (changed) writeCollection('users', users);
  if (passwordHash) {
    console.log(`  seeded user password: ${seedPassword}`);
  }
  return users;
}

function ensureMemberships(orgId: string, users: User[]): Membership[] {
  const memberships = readCollection<Membership>('memberships');
  const timestamp = daysAgo(25);
  let changed = false;

  for (const user of users) {
    const existing = memberships.find(
      (m) => m.userId === user._id && m.orgId === orgId
    );
    if (existing) continue;
    memberships.push({
      _id: oid(),
      userId: user._id,
      orgId,
      role: user.role,
      active: true,
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    changed = true;
    console.log(`+ membership created (${user.email} -> ${user.role})`);
  }

  if (changed) writeCollection('memberships', memberships);
  return memberships;
}

function resolveTemplate(): { id: string; eventName: string; slug: string } {
  const templates = readCollection<{
    _id: string;
    slug: string;
    eventName: string;
  }>('registration_templates');
  const template = templates.find((item) => item.slug === 'wonderla-bandhan-13-2');

  if (template) {
    return { id: template._id, eventName: template.eventName, slug: template.slug };
  }

  return {
    id: 'ccfe0c77198ca887156d03b8',
    eventName: 'BANDHAN 13.2',
    slug: 'wonderla-bandhan-13-2',
  };
}

function seedRegistrations(orgId: string): Registration[] {
  const existing = readCollection<Registration>('registrations');
  if (existing.length > 0 && !FORCE) {
    console.log(`= registrations skipped (${existing.length} existing, use --force to overwrite)`);
    return existing;
  }

  const template = resolveTemplate();

  const registrations: Registration[] = [
    buildRegistration(orgId, template.id, template.eventName, template.slug, {
      registrationId: 'REG-WONDERL-RH4K-8P21',
      idempotencyKey: 'mock-idem-rh4k-8p21-20261211',
      daysAgo: 1,
      status: 'CONFIRMED',
      sheets: 'SYNCED',
      drive: 'SYNCED',
      employeeFile: true,
      spouseFile: true,
      data: {
        name: 'Rahul Sharma',
        companyName: 'Hitachi Energy',
        designation: 'Senior Engineer',
        email: 'rahul.sharma@example.com',
        mobileNumber: '9845012345',
        cabReq: 'Yes',
        address: '42, 3rd Cross, Indiranagar, Bengaluru 560038',
        spouseName: 'Priya Sharma',
        employeeTicket: 'Yes',
        spouseTicket: 'Yes',
        kids: [
          { childName: 'Aarav Sharma', age: 6, heightEligibility: 'ABOVE 75 CM', ticketRequired: 'Yes' },
        ],
      },
    }),
    buildRegistration(orgId, template.id, template.eventName, template.slug, {
      registrationId: 'REG-WONDERL-AN7M-2C55',
      idempotencyKey: 'mock-idem-an7m-2c55-20261210',
      daysAgo: 2,
      hour: 14,
      status: 'CONFIRMED',
      sheets: 'SYNCED',
      drive: 'SYNCED',
      employeeFile: true,
      spouseFile: false,
      data: {
        name: 'Ananya Iyer',
        companyName: 'Infosys',
        designation: 'Product Manager',
        email: 'ananya.iyer@example.com',
        mobileNumber: '9901234567',
        cabReq: 'No',
        employeeTicket: 'Yes',
        spouseTicket: 'No',
        kids: [
          { childName: 'Ishaan Iyer', age: 9, heightEligibility: 'ABOVE 75 CM', ticketRequired: 'Yes' },
          { childName: 'Myra Iyer', age: 3, heightEligibility: 'BELOW 75 CM', ticketRequired: 'No' },
        ],
      },
    }),
    buildRegistration(orgId, template.id, template.eventName, template.slug, {
      registrationId: 'REG-WONDERL-VK3D-9B07',
      idempotencyKey: 'mock-idem-vk3d-9b07-20261209',
      daysAgo: 3,
      hour: 9,
      status: 'CONFIRMED',
      sheets: 'SYNCED',
      drive: 'PENDING',
      employeeFile: true,
      spouseFile: true,
      data: {
        name: 'Vikram Nair',
        companyName: 'Wipro',
        designation: 'Delivery Lead',
        email: 'vikram.nair@example.com',
        mobileNumber: '9812345678',
        cabReq: 'Yes',
        address: 'Flat 12B, Prestige Lakeside Habitat, Varthur, Bengaluru 560087',
        spouseName: 'Divya Nair',
        employeeTicket: 'Yes',
        spouseTicket: 'No',
      },
    }),
    buildRegistration(orgId, template.id, template.eventName, template.slug, {
      registrationId: 'REG-WONDERL-SR8T-4E62',
      idempotencyKey: 'mock-idem-sr8t-4e62-20261208',
      daysAgo: 4,
      hour: 16,
      status: 'PENDING',
      sheets: 'PENDING',
      drive: 'SKIPPED',
      employeeFile: false,
      spouseFile: false,
      data: {
        name: 'Sneha Reddy',
        companyName: 'Deloitte',
        designation: 'Consultant',
        email: 'sneha.reddy@example.com',
        mobileNumber: '9740123456',
        cabReq: 'No',
        employeeTicket: 'Yes',
        spouseTicket: 'No',
      },
    }),
    buildRegistration(orgId, template.id, template.eventName, template.slug, {
      registrationId: 'REG-WONDERL-AM5N-7F33',
      idempotencyKey: 'mock-idem-am5n-7f33-20261207',
      daysAgo: 5,
      hour: 11,
      status: 'CONFIRMED',
      sheets: 'FAILED',
      drive: 'SYNCED',
      employeeFile: true,
      spouseFile: true,
      integrationErrors: [
        {
          service: 'SHEETS',
          error: 'Google Sheets API rate limit exceeded (quota retry scheduled).',
          timestamp: daysAgo(5, 11, 20),
        },
      ],
      data: {
        name: 'Arjun Menon',
        companyName: 'TCS',
        designation: 'Engineering Manager',
        email: 'arjun.menon@example.com',
        mobileNumber: '9534567890',
        cabReq: 'Yes',
        address: '18, Palm Meadows, Whitefield, Bengaluru 560066',
        spouseName: 'Kavya Menon',
        employeeTicket: 'Yes',
        spouseTicket: 'Yes',
        kids: [
          { childName: 'Diya Menon', age: 10, heightEligibility: 'ABOVE 75 CM', ticketRequired: 'Yes' },
          { childName: 'Riaan Menon', age: 7, heightEligibility: 'ABOVE 75 CM', ticketRequired: 'Yes' },
          { childName: 'Kiara Menon', age: 2, heightEligibility: 'ABOVE 75 CM', ticketRequired: 'No' },
        ],
      },
    }),
    buildRegistration(orgId, template.id, template.eventName, template.slug, {
      registrationId: 'REG-WONDERL-PD2Q-6A18',
      idempotencyKey: 'mock-idem-pd2q-6a18-20261206',
      daysAgo: 6,
      hour: 13,
      status: 'CONFIRMED',
      sheets: 'SYNCED',
      drive: 'SYNCED',
      employeeFile: true,
      spouseFile: true,
      data: {
        name: 'Priyanka Das',
        companyName: 'Accenture',
        designation: 'Senior Analyst',
        email: 'priyanka.das@example.com',
        mobileNumber: '9678901234',
        cabReq: 'No',
        spouseName: 'Rohan Das',
        employeeTicket: 'Yes',
        spouseTicket: 'Yes',
      },
    }),
    buildRegistration(orgId, template.id, template.eventName, template.slug, {
      registrationId: 'REG-WONDERL-KR9W-1D40',
      idempotencyKey: 'mock-idem-kr9w-1d40-20261205',
      daysAgo: 7,
      hour: 10,
      status: 'CONFIRMED',
      sheets: 'SYNCED',
      drive: 'SYNCED',
      employeeFile: true,
      spouseFile: false,
      data: {
        name: 'Karthik Rao',
        companyName: 'Bosch',
        designation: 'Design Engineer',
        email: 'karthik.rao@example.com',
        mobileNumber: '9611223344',
        cabReq: 'No',
        employeeTicket: 'Yes',
        spouseTicket: 'No',
        kids: [
          { childName: 'Vihaan Rao', age: 4, heightEligibility: 'BELOW 75 CM', ticketRequired: 'Yes' },
        ],
      },
    }),
    buildRegistration(orgId, template.id, template.eventName, template.slug, {
      registrationId: 'REG-WONDERL-MK6B-3H92',
      idempotencyKey: 'mock-idem-mk6b-3h92-20261204',
      daysAgo: 8,
      hour: 15,
      status: 'CONFIRMED',
      sheets: 'SYNCED',
      drive: 'SYNCED',
      employeeFile: true,
      spouseFile: true,
      data: {
        name: 'Meera Krishnan',
        companyName: 'Cognizant',
        designation: 'HR Business Partner',
        email: 'meera.krishnan@example.com',
        mobileNumber: '9886775544',
        cabReq: 'No',
        spouseName: 'Arvind Krishnan',
        employeeTicket: 'Yes',
        spouseTicket: 'No',
      },
    }),
    buildRegistration(orgId, template.id, template.eventName, template.slug, {
      registrationId: 'REG-WONDERL-AV4L-5G77',
      idempotencyKey: 'mock-idem-av4l-5g77-20261203',
      daysAgo: 9,
      hour: 12,
      status: 'CONFIRMED',
      sheets: 'SYNCED',
      drive: 'SYNCED',
      employeeFile: true,
      spouseFile: true,
      data: {
        name: 'Aditya Verma',
        companyName: 'Siemens',
        designation: 'Program Manager',
        email: 'aditya.verma@example.com',
        mobileNumber: '9790099887',
        cabReq: 'Yes',
        address: '304, Brigade Cosmopolis, Whitefield, Bengaluru 560066',
        spouseName: 'Nisha Verma',
        employeeTicket: 'Yes',
        spouseTicket: 'Yes',
        kids: [
          { childName: 'Aarohi Verma', age: 8, heightEligibility: 'ABOVE 75 CM', ticketRequired: 'Yes' },
          { childName: 'Advik Verma', age: 2, heightEligibility: 'BELOW 75 CM', ticketRequired: 'Yes' },
        ],
      },
    }),
    buildRegistration(orgId, template.id, template.eventName, template.slug, {
      registrationId: 'REG-WONDERL-DK7X-0J63',
      idempotencyKey: 'mock-idem-dk7x-0j63-20261202',
      daysAgo: 10,
      hour: 17,
      status: 'REJECTED',
      sheets: 'FAILED',
      drive: 'SKIPPED',
      employeeFile: false,
      spouseFile: false,
      integrationErrors: [
        {
          service: 'SYSTEM',
          error: 'Duplicate employee ID detected during verification. Registration rejected.',
          timestamp: daysAgo(10, 17, 25),
        },
      ],
      data: {
        name: 'Dinesh Kumar',
        companyName: 'IBM',
        designation: 'Systems Analyst',
        email: 'dinesh.kumar@example.com',
        mobileNumber: '9566778899',
        cabReq: 'No',
        employeeTicket: 'Yes',
        spouseTicket: 'No',
      },
    }),
  ];

  writeCollection('registrations', registrations);
  console.log(`+ registrations seeded (${registrations.length})`);
  return registrations;
}

function seedCampaigns(orgId: string, templateSlug: string, registrations: Registration[]): EmailCampaign[] {
  const existing = readCollection<EmailCampaign>('email_campaigns');
  if (existing.length > 0 && !FORCE) {
    console.log(`= email campaigns skipped (${existing.length} existing, use --force to overwrite)`);
    return existing;
  }

  const registrationUrl = `http://localhost:3000/register/${templateSlug}`;
  const recipients = registrations
    .map((reg) => reg.data.email)
    .filter((email): email is string => Boolean(email));

  const sentAt = daysAgo(2, 18, 5);
  const partialAt = daysAgo(5, 18, 40);

  const campaigns: EmailCampaign[] = [
    {
      _id: oid(),
      orgId,
      subject: "You're Invited: BANDHAN 13.2 at Wonderla",
      body:
        '<h2>BANDHAN 13.2 is here!</h2>' +
        '<p>Dear Team,</p>' +
        '<p>We are delighted to invite you and your family to <strong>BANDHAN 13.2</strong> at Wonderla. ' +
        'Please complete your registration using the button below so we can arrange your passes, transport and refreshments.</p>' +
        '<p>Warm regards,<br/>Wonderla Events Team</p>',
      bannerImageUrl: 'https://vibrationevents.in/register/images/bandhanNovBG.png',
      registrationUrl,
      recipients,
      sender: 'events@wonderla.com',
      status: 'SENT',
      sentCount: recipients.length,
      failedCount: 0,
      providerMessageIds: [`gmail-mock-${oid().slice(0, 10)}`, `gmail-mock-${oid().slice(0, 10)}`],
      errorDetails: [],
      sentAt,
      createdBy: 'admin@wonderla.com',
      createdAt: daysAgo(2, 17, 30),
      updatedAt: sentAt,
    },
    {
      _id: oid(),
      orgId,
      subject: 'BANDHAN 13.2 — Last Chance to Register',
      body:
        '<h2>Final call for BANDHAN 13.2</h2>' +
        '<p>Registrations close soon. If you have not yet registered for Wonderla, please do so now.</p>' +
        '<p>— Wonderla Events Team</p>',
      bannerImageUrl: 'https://vibrationevents.in/register/images/bandhanNovBG.png',
      registrationUrl,
      recipients: recipients.slice(0, 5),
      sender: 'events@wonderla.com',
      status: 'PARTIALLY_SENT',
      sentCount: 3,
      failedCount: 2,
      providerMessageIds: [`gmail-mock-${oid().slice(0, 10)}`, `gmail-mock-${oid().slice(0, 10)}`],
      errorDetails: [
        {
          recipient: recipients[3] || 'unreachable@example.com',
          error: '550 5.1.1 Recipient address rejected: user unknown',
          timestamp: partialAt,
        },
        {
          recipient: recipients[4] || 'bounced@example.com',
          error: 'Gmail quota exceeded for the day',
          timestamp: partialAt,
        },
      ],
      sentAt: partialAt,
      createdBy: 'owner@wonderla.com',
      createdAt: daysAgo(5, 17, 50),
      updatedAt: partialAt,
    },
    {
      _id: oid(),
      orgId,
      subject: 'Reminder: Complete your BANDHAN 13.2 registration',
      body:
        '<h2>Still need to register?</h2>' +
        '<p>This is a friendly reminder to complete your BANDHAN 13.2 registration for Wonderla.</p>',
      registrationUrl,
      recipients: [],
      sender: '',
      status: 'DRAFT',
      sentCount: 0,
      failedCount: 0,
      providerMessageIds: [],
      errorDetails: [],
      createdBy: 'editor@wonderla.com',
      createdAt: daysAgo(0, 9, 20),
      updatedAt: daysAgo(0, 9, 20),
    },
  ];

  writeCollection('email_campaigns', campaigns);
  console.log(`+ email campaigns seeded (${campaigns.length})`);
  return campaigns;
}

function seedAuditLogs(
  orgId: string,
  templateSlug: string,
  templateId: string,
  registrations: Registration[]
): AuditLog[] {
  const existing = readCollection<AuditLog>('audit_logs');
  if (existing.length > 0 && !FORCE) {
    console.log(`= audit logs skipped (${existing.length} existing, use --force to overwrite)`);
    return existing;
  }

  const firstRegistration = registrations[0]?.registrationId || 'REG-WONDERL-RH4K-8P21';
  const secondRegistration = registrations[1]?.registrationId || 'REG-WONDERL-AN7M-2C55';
  const userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36';

  const entries: Array<Omit<AuditLog, '_id' | 'orgId' | 'ipAddress' | 'userAgent'>> = [
    {
      actor: 'admin@wonderla.com',
      action: 'TEMPLATE_PUBLISHED',
      resourceType: 'REGISTRATION_TEMPLATE',
      resourceId: templateId,
      beforeSummary: { status: 'DRAFT', version: 0 },
      afterSummary: { status: 'PUBLISHED', version: 1, slug: templateSlug },
      timestamp: daysAgo(30, 9, 40),
    },
    {
      actor: 'admin@wonderla.com',
      action: 'INTEGRATION_CONNECTED',
      resourceType: 'INTEGRATION',
      resourceId: 'google-workspace',
      afterSummary: { provider: 'GOOGLE_WORKSPACE', status: 'CONNECTED' },
      timestamp: daysAgo(29, 11, 10),
    },
    {
      actor: 'admin@wonderla.com',
      action: 'USER_INVITED',
      resourceType: 'USER',
      resourceId: 'editor@wonderla.com',
      afterSummary: { email: 'editor@wonderla.com', role: 'EDITOR' },
      timestamp: daysAgo(25, 10, 5),
    },
    {
      actor: 'owner@wonderla.com',
      action: 'USER_ROLE_UPDATED',
      resourceType: 'USER',
      resourceId: 'viewer@wonderla.com',
      beforeSummary: { role: 'EDITOR' },
      afterSummary: { role: 'VIEWER' },
      timestamp: daysAgo(24, 15, 35),
    },
    {
      actor: 'admin@wonderla.com',
      action: 'COMPONENT_CREATED',
      resourceType: 'COMPONENT',
      resourceId: 'kidsDetails',
      afterSummary: { key: 'kidsDetails', type: 'repeatable', category: 'Family & Kids' },
      timestamp: daysAgo(22, 12, 0),
    },
    {
      actor: 'editor@wonderla.com',
      action: 'TEMPLATE_UPDATED',
      resourceType: 'REGISTRATION_TEMPLATE',
      resourceId: templateId,
      beforeSummary: { fieldCount: 18 },
      afterSummary: { fieldCount: 20 },
      timestamp: daysAgo(18, 16, 20),
    },
    {
      actor: 'admin@wonderla.com',
      action: 'SETTINGS_UPDATED',
      resourceType: 'SYSTEM_SETTING',
      resourceId: 'UPLOAD_MAX_MB',
      beforeSummary: { value: 2 },
      afterSummary: { value: 5 },
      timestamp: daysAgo(15, 14, 45),
    },
    {
      actor: 'owner@wonderla.com',
      action: 'REGISTRATION_EXPORTED',
      resourceType: 'REGISTRATION',
      resourceId: firstRegistration,
      afterSummary: { format: 'CSV', rows: 1 },
      timestamp: daysAgo(12, 18, 10),
    },
    {
      actor: 'system',
      action: 'REGISTRATION_SYNCED',
      resourceType: 'REGISTRATION',
      resourceId: firstRegistration,
      afterSummary: { sheetsSyncStatus: 'SYNCED', driveSyncStatus: 'SYNCED' },
      timestamp: daysAgo(1, 10, 20),
    },
    {
      actor: 'system',
      action: 'REGISTRATION_SYNCED',
      resourceType: 'REGISTRATION',
      resourceId: secondRegistration,
      afterSummary: { sheetsSyncStatus: 'SYNCED' },
      timestamp: daysAgo(2, 14, 25),
    },
    {
      actor: 'admin@wonderla.com',
      action: 'REGISTRATION_STATUS_CHANGED',
      resourceType: 'REGISTRATION',
      resourceId: registrations[registrations.length - 1]?.registrationId || 'REG-WONDERL-DK7X-0J63',
      beforeSummary: { status: 'PENDING' },
      afterSummary: { status: 'REJECTED', reason: 'Duplicate employee ID' },
      timestamp: daysAgo(10, 17, 30),
    },
    {
      actor: 'editor@wonderla.com',
      action: 'EMAIL_CAMPAIGN_CREATED',
      resourceType: 'EMAIL_CAMPAIGN',
      resourceId: 'BANDHAN 13.2 Reminder',
      afterSummary: { status: 'DRAFT' },
      timestamp: daysAgo(0, 9, 20),
    },
  ];

  const logs: AuditLog[] = entries.map((entry, index) => ({
    _id: oid(),
    orgId,
    ...entry,
    ipAddress: index % 2 === 0 ? '103.45.67.89' : '49.207.12.34',
    userAgent,
  }));

  logs.sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));
  writeCollection('audit_logs', logs);
  console.log(`+ audit logs seeded (${logs.length})`);
  return logs;
}

async function main(): Promise<void> {
  ensureDataDir();

  console.log('=== FormPilot local mock data setup ===');
  const org = ensureOrganization();
  const users = await ensureUsers();
  ensureMemberships(org._id, users);

  const template = resolveTemplate();
  const registrations = seedRegistrations(org._id);
  seedCampaigns(org._id, template.slug, registrations);
  seedAuditLogs(org._id, template.slug, template.id, registrations);

  console.log('\nMock data is ready in ./data');
  console.log('Restart `npm run dev` so the local store reloads the JSON files.');
}

main();
