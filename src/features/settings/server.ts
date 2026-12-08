import { redirect } from 'next/navigation';
import connectDB from '@/lib/db/mongoose';
import SystemSetting from '@/models/SystemSetting';
import Integration from '@/models/Integration';
import AuditLog, { IAuditLogDocument } from '@/models/AuditLog';
import { resolveOrgContext, withOrgScope } from '@/lib/org/context';

export interface SettingsIntegrationSummary {
  provider?: string;
  ownerEmail?: string;
  status?: string;
  lastTestedAt?: string;
  lastTestResult?: {
    success?: boolean;
    message?: string;
    services?: {
      drive?: boolean;
      sheets?: boolean;
      gmail?: boolean;
    };
  };
  config?: {
    rootDriveFolderId?: string;
    defaultSpreadsheetId?: string;
    defaultSenderEmail?: string;
  };
}

export interface SettingsPageData {
  settings: Record<string, unknown>;
  integration: SettingsIntegrationSummary | null;
  auditLogs: IAuditLogDocument[];
}

export async function loadSettingsData(): Promise<SettingsPageData> {
  const context = await resolveOrgContext();
  if (context.role !== 'ADMIN') {
    redirect('/unauthorized');
  }

  const { orgId, isDefaultOrg } = context;
  await connectDB();

  const [settingsList, rawIntegration, rawAuditLogs] = await Promise.all([
    SystemSetting.find(withOrgScope({}, orgId, isDefaultOrg)).lean(),
    Integration.findOne(
      withOrgScope({ provider: 'GOOGLE_WORKSPACE' }, orgId, isDefaultOrg)
    ).lean(),
    AuditLog.find(withOrgScope({}, orgId, isDefaultOrg))
      .sort({ timestamp: -1 })
      .limit(50)
      .lean(),
  ]);

  const settings: Record<string, unknown> = {};
  for (const item of settingsList) {
    settings[item.key] = item.value;
  }

  return {
    settings,
    integration: rawIntegration
      ? {
          provider: rawIntegration.provider,
          ownerEmail: rawIntegration.ownerEmail,
          status: rawIntegration.status,
          lastTestedAt: rawIntegration.lastTestedAt?.toISOString(),
          lastTestResult: rawIntegration.lastTestResult,
          config: rawIntegration.config,
        }
      : null,
    auditLogs: JSON.parse(JSON.stringify(rawAuditLogs)) as IAuditLogDocument[],
  };
}
