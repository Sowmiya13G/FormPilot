import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db/mongoose';
import EmailClientGroup from '@/models/EmailClientGroup';
import { handleAuthError } from '@/lib/auth/permissions';
import { requireOrgContext, requireOrgEditor, withOrgScope } from '@/lib/org/context';

function parseEmailList(input: unknown): string[] {
  if (Array.isArray(input)) {
    return input
      .map((e) => String(e).trim())
      .filter((e) => e.includes('@'));
  }
  if (typeof input === 'string') {
    return input
      .split(/[\n,;]+/)
      .map((e) => e.trim())
      .filter((e) => e.includes('@'));
  }
  return [];
}

export async function GET() {
  try {
    const { orgId, isDefaultOrg } = await requireOrgContext();
    await connectDB();

    const groups = await EmailClientGroup.find(withOrgScope({}, orgId, isDefaultOrg))
      .sort({ clientName: 1 })
      .lean();

    return NextResponse.json({ success: true, groups });
  } catch (error) {
    return handleAuthError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, orgId } = await requireOrgEditor();
    const body = await request.json();

    const clientName = typeof body.clientName === 'string' ? body.clientName.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : undefined;
    const toEmails = parseEmailList(body.toEmails);
    const ccEmails = parseEmailList(body.ccEmails);

    if (!clientName) {
      return NextResponse.json({ error: 'Client name is required' }, { status: 400 });
    }
    if (toEmails.length === 0) {
      return NextResponse.json(
        { error: 'At least one valid To email address is required' },
        { status: 400 }
      );
    }

    await connectDB();

    const group = await EmailClientGroup.create({
      orgId,
      clientName,
      description,
      toEmails,
      ccEmails,
      createdBy: user.email,
    });

    return NextResponse.json({ success: true, group }, { status: 201 });
  } catch (error) {
    return handleAuthError(error);
  }
}
