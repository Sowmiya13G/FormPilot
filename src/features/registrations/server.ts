import connectDB from '@/lib/db/mongoose';
import Registration from '@/models/Registration';
import { requireOrgContext, withOrgScope } from '@/lib/org/context';
import { IRegistration } from '@/types';

export interface RegistrationsPageData {
  registrations: IRegistration[];
  total: number;
  distinctEvents: string[];
}

export async function loadRegistrations(): Promise<RegistrationsPageData> {
  const { orgId, isDefaultOrg } = await requireOrgContext();
  await connectDB();

  const scope = withOrgScope({}, orgId, isDefaultOrg);
  const [rawRegistrations, total, distinctEvents] = await Promise.all([
    Registration.find(scope).sort({ createdAt: -1 }).limit(20).lean(),
    Registration.countDocuments(scope),
    Registration.distinct('eventName', scope),
  ]);

  return {
    registrations: JSON.parse(JSON.stringify(rawRegistrations)) as IRegistration[],
    total,
    distinctEvents: distinctEvents.filter(Boolean) as string[],
  };
}
