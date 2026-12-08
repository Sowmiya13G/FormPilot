import connectDB from '@/lib/db/mongoose';
import RegistrationTemplate from '@/models/RegistrationTemplate';
import EmailCampaign from '@/models/EmailCampaign';
import { requireOrgContext, withOrgScope } from '@/lib/org/context';
import { IEmailCampaign, IRegistrationTemplate } from '@/types';

export interface EmailComposerPageData {
  templates: IRegistrationTemplate[];
  campaigns: IEmailCampaign[];
  siteUrl: string;
}

export async function loadEmailComposerData(): Promise<EmailComposerPageData> {
  const { orgId, isDefaultOrg } = await requireOrgContext();
  await connectDB();

  const [rawTemplates, rawCampaigns] = await Promise.all([
    RegistrationTemplate.find(withOrgScope({ status: 'PUBLISHED' }, orgId, isDefaultOrg))
      .sort({ updatedAt: -1 })
      .lean(),
    EmailCampaign.find(withOrgScope({}, orgId, isDefaultOrg))
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
  ]);

  return {
    templates: JSON.parse(JSON.stringify(rawTemplates)) as IRegistrationTemplate[],
    campaigns: JSON.parse(JSON.stringify(rawCampaigns)) as IEmailCampaign[],
    siteUrl: process.env.NEXTAUTH_URL || 'http://localhost:3000',
  };
}
