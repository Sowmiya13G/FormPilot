import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db/mongoose';
import SystemSetting from '@/models/SystemSetting';
import Integration from '@/models/Integration';
import { handleAuthError } from '@/lib/auth/permissions';
import { requireOrgAdmin, withOrgScope } from '@/lib/org/context';
import { SessionUser } from '@/types';

export async function GET() {
  let orgId: string;
  let isDefaultOrg: boolean;
  try {
    ({ orgId, isDefaultOrg } = await requireOrgAdmin());
  } catch (error) {
    return handleAuthError(error);
  }

  try {
    await connectDB();

    const [settingsList, integration] = await Promise.all([
      SystemSetting.find(withOrgScope({}, orgId, isDefaultOrg)).lean(),
      Integration.findOne(
        withOrgScope({ provider: 'GOOGLE_WORKSPACE' }, orgId, isDefaultOrg)
      ).lean(),
    ]);

    const settingsMap: Record<string, unknown> = {};
    for (const item of settingsList) {
      settingsMap[item.key] = item.value;
    }

    return NextResponse.json({
      settings: settingsMap,
      integration: integration
        ? {
            provider: integration.provider,
            ownerEmail: integration.ownerEmail,
            status: integration.status,
            lastTestedAt: integration.lastTestedAt,
            lastTestResult: integration.lastTestResult,
            config: integration.config,
          }
        : null,
    });
  } catch (err) {
    console.error('Error fetching system settings:', err);
    return NextResponse.json(
      { error: 'Failed to retrieve system settings' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  let admin: SessionUser;
  let orgId: string;
  let isDefaultOrg: boolean;
  try {
    const context = await requireOrgAdmin();
    admin = context.user;
    orgId = context.orgId;
    isDefaultOrg = context.isDefaultOrg;
  } catch (error) {
    return handleAuthError(error);
  }

  try {
    const body = await request.json();
    await connectDB();

    const { settings, googleConfig } = body;

    if (settings && typeof settings === 'object') {
      for (const [key, val] of Object.entries(settings)) {
        const existing = await SystemSetting.findOne(
          withOrgScope({ key }, orgId, isDefaultOrg)
        );
        if (existing) {
          await SystemSetting.updateOne(
            { _id: existing._id },
            { $set: { orgId, value: val, updatedBy: admin.email } }
          );
        } else {
          await SystemSetting.create({
            orgId,
            key,
            value: val,
            updatedBy: admin.email,
          });
        }
      }
    }

    if (googleConfig && typeof googleConfig === 'object') {
      const existing = await Integration.findOne(
        withOrgScope({ provider: 'GOOGLE_WORKSPACE' }, orgId, isDefaultOrg)
      );

      const nextConfig = {
        ...(existing?.config || {}),
        ...googleConfig,
      };

      if (existing) {
        await Integration.updateOne(
          { _id: existing._id },
          { $set: { orgId, config: nextConfig } }
        );
      } else {
        await Integration.create({
          orgId,
          provider: 'GOOGLE_WORKSPACE',
          config: nextConfig,
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Settings updated successfully.',
    });
  } catch (err) {
    console.error('Error updating system settings:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update settings' },
      { status: 500 }
    );
  }
}

