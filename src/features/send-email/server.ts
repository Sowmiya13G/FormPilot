import connectDB from '@/lib/db/mongoose';
import RegistrationTemplate from '@/models/RegistrationTemplate';
import EmailCampaign from '@/models/EmailCampaign';
import EmailClientGroup from '@/models/EmailClientGroup';
import SystemSetting from '@/models/SystemSetting';
import { DEFAULT_SENDER_EMAIL } from '@/lib/email/gmail';
import { findGoogleIntegration } from '@/lib/google/integration';
import { requireOrgContext, withOrgScope } from '@/lib/org/context';
import { IEmailCampaign, IEmailClientGroup, IRegistrationTemplate } from '@/types';

export interface EmailComposerPageData {
  templates: IRegistrationTemplate[];
  campaigns: IEmailCampaign[];
  clientGroups: IEmailClientGroup[];
  signatureHtml: string;
  senderEmail: string;
  gmailConnected: boolean;
  connectedEmail?: string;
  siteUrl: string;
}

export async function loadEmailComposerData(): Promise<EmailComposerPageData> {
  const { orgId, isDefaultOrg } = await requireOrgContext();
  await connectDB();

  const [rawTemplates, rawCampaigns, rawClientGroups, sigSetting, senderSetting, googleIntegration] =
    await Promise.all([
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
      SystemSetting.findOne(
        withOrgScope({ key: 'defaultSenderEmail' }, orgId, isDefaultOrg)
      ).lean(),
      findGoogleIntegration(orgId),
    ]);

  const resolvedSenderEmail =
    (googleIntegration?.status === 'CONNECTED' && googleIntegration.ownerEmail) ||
    (typeof senderSetting?.value === 'string' && senderSetting.value.trim()
      ? senderSetting.value.trim()
      : DEFAULT_SENDER_EMAIL);

  return {
    templates: JSON.parse(JSON.stringify(rawTemplates)) as IRegistrationTemplate[],
    campaigns: JSON.parse(JSON.stringify(rawCampaigns)) as IEmailCampaign[],
    clientGroups: JSON.parse(JSON.stringify(rawClientGroups)) as IEmailClientGroup[],
    signatureHtml: typeof sigSetting?.value === 'string' ? sigSetting.value : '',
    senderEmail: resolvedSenderEmail,
    gmailConnected: googleIntegration?.status === 'CONNECTED',
    connectedEmail: googleIntegration?.ownerEmail,
    siteUrl:
      process.env.PUBLIC_API_BASE_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.NEXTAUTH_URL ||
      'http://localhost:3000',
  };
}
