import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db/mongoose';
import Registration from '@/models/Registration';
import RegistrationTemplate from '@/models/RegistrationTemplate';
import { syncRegistrationToSheet } from '@/lib/google/sheets';
import { safeGoogleErrorMessage } from '@/lib/google/errors';
import { IRegistrationTemplate } from '@/types';
import { handleAuthError } from '@/lib/auth/permissions';
import { requireOrgEditor, withOrgScope } from '@/lib/org/context';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ registrationId: string }> }
) {
  let orgId: string;
  let isDefaultOrg: boolean;
  try {
    ({ orgId, isDefaultOrg } = await requireOrgEditor());
  } catch (error) {
    return handleAuthError(error);
  }

  try {
    const { registrationId } = await params;
    await connectDB();

    const registration = await Registration.findOne(
      withOrgScope(
        {
          $or: [
            { registrationId },
            { _id: registrationId.match(/^[0-9a-fA-F]{24}$/) ? registrationId : null },
          ],
        },
        orgId,
        isDefaultOrg
      )
    );

    if (!registration) {
      return NextResponse.json({ error: 'Registration not found' }, { status: 404 });
    }

    const rawTemplate = await RegistrationTemplate.findOne(
      withOrgScope({ _id: registration.templateId }, orgId, isDefaultOrg)
    ).lean();
    if (!rawTemplate) {
      return NextResponse.json(
        { error: 'Associated event template not found' },
        { status: 404 }
      );
    }

    const template: IRegistrationTemplate = JSON.parse(JSON.stringify(rawTemplate));

    try {
      const syncResult = await syncRegistrationToSheet(template, registration, orgId);

      registration.sheetsSyncStatus = 'SYNCED';
      await registration.save();

      return NextResponse.json({
        success: true,
        message: 'Registration synchronized to Google Sheets successfully.',
        updatedRange: syncResult.updatedRange,
      });
    } catch (syncError) {
      const errorMessage = safeGoogleErrorMessage(
        syncError,
        'Unknown synchronization error'
      );

      registration.sheetsSyncStatus = 'FAILED';
      registration.integrationErrors.push({
        service: 'SHEETS',
        error: errorMessage,
        timestamp: new Date(),
      });
      await registration.save();

      return NextResponse.json(
        {
          error: `Sheets sync failed: ${errorMessage}`,
          sheetsSyncStatus: 'FAILED',
        },
        { status: 500 }
      );
    }
  } catch (err) {
    console.error('Error in manual sheets sync retry:', err);
    return NextResponse.json(
      { error: 'Internal error processing sync retry' },
      { status: 500 }
    );
  }
}

