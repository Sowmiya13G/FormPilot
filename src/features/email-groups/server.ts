import connectDB from '@/lib/db/mongoose';
import EmailClientGroup from '@/models/EmailClientGroup';
import SystemSetting from '@/models/SystemSetting';
import { DEFAULT_SENDER_EMAIL } from '@/lib/email/gmail';
import { requireOrgContext, withOrgScope } from '@/lib/org/context';
import { IEmailClientGroup } from '@/types';

export interface EmailGroupsPageData {
  groups: IEmailClientGroup[];
  defaultSenderEmail: string;
}

export async function loadEmailGroupsData(): Promise<EmailGroupsPageData> {
  const { orgId, isDefaultOrg } = await requireOrgContext();
  await connectDB();

  const [rawGroups, senderSetting] = await Promise.all([
    EmailClientGroup.find(withOrgScope({}, orgId, isDefaultOrg))
      .sort({ clientName: 1 })
      .lean(),
    SystemSetting.findOne(
      withOrgScope({ key: 'defaultSenderEmail' }, orgId, isDefaultOrg)
    ).lean(),
  ]);

  const defaultSenderEmail =
    typeof senderSetting?.value === 'string' && senderSetting.value.trim()
      ? senderSetting.value.trim()
      : DEFAULT_SENDER_EMAIL;

  return {
    groups: JSON.parse(JSON.stringify(rawGroups)) as IEmailClientGroup[],
    defaultSenderEmail,
  };
}
