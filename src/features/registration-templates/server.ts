import connectDB from '@/lib/db/mongoose';
import RegistrationTemplate from '@/models/RegistrationTemplate';
import { requireOrgContext, withOrgScope } from '@/lib/org/context';
import { IRegistrationTemplate } from '@/types';

export async function loadTemplates(): Promise<IRegistrationTemplate[]> {
  const { orgId, isDefaultOrg } = await requireOrgContext();
  await connectDB();

  const rawTemplates = await RegistrationTemplate.find(withOrgScope({}, orgId, isDefaultOrg))
    .sort({ updatedAt: -1 })
    .lean();

  return JSON.parse(JSON.stringify(rawTemplates)) as IRegistrationTemplate[];
}
