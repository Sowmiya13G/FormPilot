import connectDB from '@/lib/db/mongoose';
import RegistrationTemplate from '@/models/RegistrationTemplate';
import Registration from '@/models/Registration';
import { withOrgScope } from '@/lib/org/context';
import { logAudit } from '@/lib/audit';
import { getStartOfDayUtc, isEventExpired } from './dates';

export { getStartOfDayUtc, isEventExpired };

export interface ExpiredCleanupResult {
  deletedTemplates: number;
  deletedRegistrations: number;
  deletedSlugs: string[];
}

/**
 * Deletes expired event templates and their registrations from MongoDB only.
 * Google Sheets rows are intentionally preserved.
 */
export async function cleanupExpiredEvents(options?: {
  orgId?: string;
  isDefaultOrg?: boolean;
  now?: Date;
}): Promise<ExpiredCleanupResult> {
  await connectDB();

  const cutoff = getStartOfDayUtc(options?.now ?? new Date());
  const baseFilter: Record<string, unknown> = {
    eventDate: { $lt: cutoff },
  };

  const query = options?.orgId
    ? withOrgScope(baseFilter, options.orgId, Boolean(options.isDefaultOrg))
    : baseFilter;

  const expiredTemplates = await RegistrationTemplate.find(query)
    .select('_id slug eventName orgId')
    .lean();

  if (expiredTemplates.length === 0) {
    return {
      deletedTemplates: 0,
      deletedRegistrations: 0,
      deletedSlugs: [],
    };
  }

  const expiredIds = expiredTemplates.map((t) => t._id);
  const deletedSlugs = expiredTemplates.map((t) => t.slug);

  const regDeleteRes = await Registration.deleteMany({
    templateId: { $in: expiredIds },
  });

  const tmplDeleteRes = await RegistrationTemplate.deleteMany({
    _id: { $in: expiredIds },
  });

  await logAudit({
    orgId: options?.orgId,
    actor: 'system-cleanup',
    action: 'EVENT_EXPIRED_CLEANUP',
    resourceType: 'RegistrationTemplate',
    resourceId: expiredIds.map(String).join(','),
    afterSummary: {
      cutoff: cutoff.toISOString(),
      deletedTemplates: tmplDeleteRes.deletedCount || 0,
      deletedRegistrations: regDeleteRes.deletedCount || 0,
      deletedSlugs,
      googleSheetsPreserved: true,
    },
  });

  return {
    deletedTemplates: tmplDeleteRes.deletedCount || 0,
    deletedRegistrations: regDeleteRes.deletedCount || 0,
    deletedSlugs,
  };
}
