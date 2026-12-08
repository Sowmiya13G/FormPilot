import { NextRequest, NextResponse } from 'next/server';
import { listDriveFolders, ensureEventFolder } from '@/lib/google/drive';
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
    const parentId = searchParams.get('parentId') || undefined;

    const folders = await listDriveFolders(parentId, orgId);
    return NextResponse.json({ folders });
  } catch (err) {
    console.error(
      'Error listing drive folders:',
      safeGoogleErrorMessage(err, 'Failed to list folders')
    );
    return NextResponse.json(
      { error: safeGoogleErrorMessage(err, 'Failed to list folders') },
      { status: 500 }
    );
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
    const body = await request.json();
    const { eventName, parentFolderId } = body;

    if (!eventName) {
      return NextResponse.json(
        { error: 'eventName is required to create an event folder' },
        { status: 400 }
      );
    }

    const folderId = await ensureEventFolder(eventName, parentFolderId, orgId);
    return NextResponse.json({ success: true, folderId });
  } catch (err) {
    console.error(
      'Error creating event drive folder:',
      safeGoogleErrorMessage(err, 'Failed to create folder')
    );
    return NextResponse.json(
      { error: safeGoogleErrorMessage(err, 'Failed to create folder') },
      { status: 500 }
    );
  }
}

