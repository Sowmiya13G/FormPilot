import { NextRequest, NextResponse } from 'next/server';
import { testSheetsConnection } from '@/lib/google/sheets';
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
    const spreadsheetId = searchParams.get('spreadsheetId') || undefined;
    const result = await testSheetsConnection(spreadsheetId, orgId);
    return NextResponse.json(result, { status: result.success ? 200 : 500 });
  } catch (err) {
    const message = safeGoogleErrorMessage(err, 'Google Sheets test failed');
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  let orgId: string;
  try {
    const ctx = await requireOrgAdmin();
    orgId = ctx.orgId;
  } catch (error) {
    return handleAuthError(error);
  }
  try {
    const body = await request.json().catch(() => ({}));
    const result = await testSheetsConnection(body.spreadsheetId, orgId);
    return NextResponse.json(result, { status: result.success ? 200 : 500 });
  } catch (err) {
    const message = safeGoogleErrorMessage(err, 'Google Sheets test failed');
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

