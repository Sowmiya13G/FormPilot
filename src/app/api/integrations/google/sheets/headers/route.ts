import { NextRequest, NextResponse } from 'next/server';
import { fetchSheetHeaders } from '@/lib/google/sheets';
import { safeGoogleErrorMessage } from '@/lib/google/errors';
import { handleAuthError } from '@/lib/auth/permissions';
import { requireOrgAdmin } from '@/lib/org/context';

export async function GET(request: NextRequest) {
  let orgId: string;
  try {
    const ctx = await requireOrgAdmin();
    orgId = ctx.orgId;
  } catch (error) {
    return handleAuthError(error);
  }

  try {
    const { searchParams } = new URL(request.url);
    const spreadsheetId = searchParams.get('spreadsheetId');
    const sheetTabId = searchParams.get('sheetTabId') || 'Registrations';

    if (!spreadsheetId) {
      return NextResponse.json(
        { error: 'spreadsheetId query parameter is required' },
        { status: 400 }
      );
    }

    const headers = await fetchSheetHeaders(spreadsheetId, sheetTabId, orgId);
    return NextResponse.json({ headers });
  } catch (err) {
    console.error(
      'Error fetching sheet headers:',
      safeGoogleErrorMessage(err, 'Failed to retrieve spreadsheet headers')
    );
    return NextResponse.json(
      { error: safeGoogleErrorMessage(err, 'Failed to retrieve spreadsheet headers') },
      { status: 500 }
    );
  }
}

