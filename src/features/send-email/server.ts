import connectDB from '@/lib/db/mongoose';
import RegistrationTemplate from '@/models/RegistrationTemplate';
import EmailCampaign from '@/models/EmailCampaign';
import EmailClientGroup from '@/models/EmailClientGroup';
import SystemSetting from '@/models/SystemSetting';
import { DEFAULT_SENDER_EMAIL } from '@/lib/email/gmail';
import { requireOrgContext, withOrgScope } from '@/lib/org/context';
import { IEmailCampaign, IEmailClientGroup, IRegistrationTemplate } from '@/types';

export interface EmailComposerPageData {
  templates: IRegistrationTemplate[];
  campaigns: IEmailCampaign[];
  clientGroups: IEmailClientGroup[];
  signatureHtml: string;
  senderEmail: string;
  siteUrl: string;
}

export async function loadEmailComposerData(): Promise<EmailComposerPageData> {
  const { orgId, isDefaultOrg } = await requireOrgContext();
  await connectDB();

  const [rawTemplates, rawCampaigns, rawClientGroups, sigSetting] = await Promise.all([
    RegistrationTemplate.find(withOrgScope({ status: 'PUBLISHED' }, orgId, isDefaultOrg))
      .sort({ updatedAt: -1 })
      .lean(),
    EmailCampaign.find(withOrgScope({}, orgId, isDefaultOrg))
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
    EmailClientGroup.find(withOrgScope({}, orgId, isDefaultOrg))
      .sort({ clientName: 1 })
      .lean(),
    SystemSetting.findOne(
      withOrgScope({ key: 'emailSignatureHtml' }, orgId, isDefaultOrg)
    ).lean(),
  ]);

  return {
    templates: JSON.parse(JSON.stringify(rawTemplates)) as IRegistrationTemplate[],
    campaigns: JSON.parse(JSON.stringify(rawCampaigns)) as IEmailCampaign[],
    clientGroups: JSON.parse(JSON.stringify(rawClientGroups)) as IEmailClientGroup[],
    signatureHtml: typeof sigSetting?.value === 'string' ? sigSetting.value : '',
    senderEmail: DEFAULT_SENDER_EMAIL,
    siteUrl: process.env.NEXTAUTH_URL || 'http://localhost:3000',
  };
}
