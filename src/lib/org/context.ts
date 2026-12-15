import connectDB from '@/lib/db/mongoose';
import Organization from '@/models/Organization';
import Membership from '@/models/Membership';
import { requireAuth } from '@/lib/auth/permissions';
import { IMembership, IOrganization, Role, SessionUser } from '@/types';
import { DEFAULT_ORG_NAME, DEFAULT_ORG_SLUG } from '@/lib/org/constants';

export { DEFAULT_ORG_NAME, DEFAULT_ORG_SLUG };

export interface OrgContext {
  user: SessionUser;
  organization: IOrganization;
  membership: IMembership;
  orgId: string;
  role: Role;
  isDefaultOrg: boolean;
}

function toPlain<T>(value: unknown): T {
  if (value && typeof value === 'object' && 'toObject' in value) {
    return (value as { toObject: () => T }).toObject();
  }
  return value as T;
}

/** Returns the default organization, creating it on first use. */
export async function getDefaultOrganization(): Promise<IOrganization> {
  await connectDB();

  const existing = (await Organization.findOne({ slug: DEFAULT_ORG_SLUG }).lean()) as
    | IOrganization
    | null;

  if (existing) {
    if (existing.active === false) {
      throw new Error('FORBIDDEN');
    }
    return existing;
  }

  try {
    const created = await Organization.create({
      name: DEFAULT_ORG_NAME,
      slug: DEFAULT_ORG_SLUG,
      active: true,
      createdBy: 'system',
    });
    return toPlain<IOrganization>(created);
  } catch (error) {
    // A concurrent request may have created it first.
    const raced = (await Organization.findOne({ slug: DEFAULT_ORG_SLUG }).lean()) as
      | IOrganization
      | null;
    if (raced) return raced;
    throw error;
  }
}

async function getOrganizationById(orgId: string): Promise<IOrganization | null> {
  const org = (await Organization.findById(orgId).lean()) as IOrganization | null;
  if (!org || org.active === false) return null;
  return org;
}

async function findOrCreateMembership(
  userId: string,
  orgId: string,
  role: Role
): Promise<IMembership> {
  const existing = (await Membership.findOne({ userId, orgId }).lean()) as IMembership | null;

  if (existing) {
    if (existing.active === false) {
      throw new Error('FORBIDDEN');
    }
    return existing;
  }

  const created = await Membership.create({ userId, orgId, role, active: true });
  return toPlain<IMembership>(created);
}

/**
 * Resolves the organization context for a user.
 *
 * Backward compatibility: users without a membership are bootstrapped into the
 * default organization using their existing global role.
 */
export async function resolveOrgContext(user?: SessionUser): Promise<OrgContext> {
  const current = user ?? (await requireAuth());
  await connectDB();

  const memberships = (await Membership.find({ userId: current.id, active: true }).lean()) as
    | IMembership[]
    | [];

  let membership = current.orgId
    ? memberships.find((item) => String(item.orgId) === current.orgId)
    : memberships[0];

  let organization: IOrganization | null = membership
    ? await getOrganizationById(String(membership.orgId))
    : null;

  if (!membership || !organization) {
    organization = await getDefaultOrganization();
    membership = await findOrCreateMembership(current.id, String(organization._id), current.role);
  }

  return {
    user: current,
    organization,
    membership,
    orgId: String(membership.orgId),
    role: membership.role,
    isDefaultOrg: organization.slug === DEFAULT_ORG_SLUG,
  };
}

/** Resolves org context and optionally enforces a membership role. */
export async function requireOrgContext(requiredRoles?: Role[]): Promise<OrgContext> {
  const context = await resolveOrgContext();
  if (requiredRoles && !requiredRoles.includes(context.role)) {
    throw new Error('FORBIDDEN');
  }
  return context;
}

export async function requireOrgAdmin(): Promise<OrgContext> {
  return requireOrgContext(['ADMIN']);
}

export async function requireOrgEditor(): Promise<OrgContext> {
  return requireOrgContext(['ADMIN', 'EDITOR']);
}

/**
 * Builds a filter that isolates tenant data.
 *
 * Legacy documents created before multi-tenancy lack `orgId`; they are only
 * visible to the default organization to avoid cross-tenant leakage.
 */
export function orgScope(
  orgId: string,
  isDefaultOrg: boolean
): Record<string, unknown> {
  return isDefaultOrg
    ? { $or: [{ orgId }, { orgId: { $exists: false } }, { orgId: null }, { orgId: '' }] }
    : { orgId };
}

export function withOrgScope(
  filter: Record<string, unknown>,
  orgId: string,
  isDefaultOrg: boolean
): Record<string, unknown> {
  const scope = orgScope(orgId, isDefaultOrg);
  return Object.keys(filter).length > 0 ? { $and: [filter, scope] } : scope;
}
