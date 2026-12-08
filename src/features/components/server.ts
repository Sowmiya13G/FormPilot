import connectDB from '@/lib/db/mongoose';
import Component from '@/models/Component';
import { requireOrgContext, withOrgScope } from '@/lib/org/context';
import { IComponent } from '@/types';

export async function loadComponents(): Promise<IComponent[]> {
  const { orgId, isDefaultOrg } = await requireOrgContext();
  await connectDB();

  const rawComponents = await Component.find(withOrgScope({}, orgId, isDefaultOrg))
    .sort({ category: 1, label: 1 })
    .lean();

  return JSON.parse(JSON.stringify(rawComponents)) as IComponent[];
}
