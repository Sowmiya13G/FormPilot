import { NextResponse } from 'next/server';
import { testDriveConnection } from '@/lib/google/drive';
import { safeGoogleErrorMessage } from '@/lib/google/errors';
import { handleAuthError } from '@/lib/auth/permissions';
import { requireOrgAdmin } from '@/lib/org/context';

export async function GET() {
  let orgId: string;
  try {
    const ctx = await requireOrgAdmin();
    orgId = ctx.orgId;
  } catch (error) {
    return handleAuthError(error);
  }
  try {
    const result = await testDriveConnection(orgId);
    return NextResponse.json(result, { status: result.success ? 200 : 500 });
  } catch (err) {
    const message = safeGoogleErrorMessage(err, 'Google Drive test failed');
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function POST() {
  let orgId: string;
  try {
    const ctx = await requireOrgAdmin();
    orgId = ctx.orgId;
  } catch (error) {
    return handleAuthError(error);
  }
  try {
    const result = await testDriveConnection(orgId);
    return NextResponse.json(result, { status: result.success ? 200 : 500 });
  } catch (err) {
    const message = safeGoogleErrorMessage(err, 'Google Drive test failed');
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

