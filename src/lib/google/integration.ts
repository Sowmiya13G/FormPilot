import connectDB from '@/lib/db/mongoose';
import Integration, { IIntegrationDocument } from '@/models/Integration';
import Organization from '@/models/Organization';
import { DEFAULT_ORG_SLUG } from '@/lib/org/constants';

/**
 * Resolves the Google Workspace integration for an organization.
 *
 * For the default organization, a legacy integration recorded before
 * multi-tenancy is adopted (orgId backfilled) on first access.
 */
export async function findGoogleIntegration(
  orgId?: string
): Promise<IIntegrationDocument | null> {
  await connectDB();

  if (!orgId) {
    return Integration.findOne({ provider: 'GOOGLE_WORKSPACE' }) as Promise<IIntegrationDocument | null>;
  }

  const exact = (await Integration.findOne({
    provider: 'GOOGLE_WORKSPACE',
    orgId,
  })) as IIntegrationDocument | null;

  if (exact) {
    return exact;
  }

  const defaultOrg = (await Organization.findOne({ slug: DEFAULT_ORG_SLUG }).lean()) as {
    _id: string;
  } | null;

  if (!defaultOrg || String(defaultOrg._id) !== String(orgId)) {
    return null;
  }

  const legacy = (await Integration.findOne({
    provider: 'GOOGLE_WORKSPACE',
    orgId: { $exists: false },
  })) as IIntegrationDocument | null;

  if (!legacy) {
    return null;
  }

  legacy.orgId = orgId;
  await legacy.save();
  return legacy;
}
