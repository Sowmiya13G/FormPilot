import { NextRequest, NextResponse } from 'next/server';
import { testDriveConnection } from '@/lib/google/drive';
import { testSheetsConnection } from '@/lib/google/sheets';
import { testGmailConnection } from '@/lib/email/gmail';
import { findGoogleIntegration } from '@/lib/google/integration';
import { safeGoogleErrorMessage } from '@/lib/google/errors';
import { handleAuthError } from '@/lib/auth/permissions';
import { requireOrgAdmin } from '@/lib/org/context';

export async function POST(request: NextRequest) {
  let orgId: string;
  try {
    const ctx = await requireOrgAdmin();
    orgId = ctx.orgId;
  } catch (error) {
    return handleAuthError(error);
  }

  try {
    const { searchParams } = new URL(request.url);
    const service = searchParams.get('service');
    const body = await request.json().catch(() => ({}));

    const integration = await findGoogleIntegration(orgId);

    if (service === 'drive') {
      const res = await testDriveConnection(orgId);
      return NextResponse.json(res, { status: res.success ? 200 : 500 });
    }

    if (service === 'sheets') {
      const targetSpreadsheetId = body.spreadsheetId || integration?.config?.defaultSpreadsheetId;
      const res = await testSheetsConnection(targetSpreadsheetId, orgId);
      return NextResponse.json(res, { status: res.success ? 200 : 500 });
    }

    if (service === 'gmail') {
      const res = await testGmailConnection(orgId);
      return NextResponse.json(res, { status: res.success ? 200 : 500 });
    }

    // Default: Test all three services
    const [driveResult, sheetsResult, gmailResult] = await Promise.all([
      testDriveConnection(orgId),
      testSheetsConnection(body.spreadsheetId || integration?.config?.defaultSpreadsheetId, orgId),
      testGmailConnection(orgId),
    ]);

    const allSuccessful = driveResult.success && sheetsResult.success && gmailResult.success;

    if (integration) {
      integration.status = allSuccessful ? 'CONNECTED' : 'ERROR';
      integration.lastTestedAt = new Date();
      integration.lastTestResult = {
        success: allSuccessful,
        message: allSuccessful
          ? 'All Google Workspace APIs operational.'
          : 'One or more Google Workspace services encountered an error.',
        services: {
          drive: driveResult.success,
          sheets: sheetsResult.success,
          gmail: gmailResult.success,
        },
      };
      await integration.save();
    }

    return NextResponse.json({
      success: allSuccessful,
      services: {
        drive: driveResult,
        sheets: sheetsResult,
        gmail: gmailResult,
      },
    });
  } catch (err) {
    console.error(
      'Error running Google Workspace diagnostic test:',
      safeGoogleErrorMessage(err, 'Diagnostic test failed')
    );
    return NextResponse.json(
      { error: safeGoogleErrorMessage(err, 'Diagnostic test failed') },
      { status: 500 }
    );
  }
}

