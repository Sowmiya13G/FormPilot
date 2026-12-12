import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db/mongoose';
import EmailClientGroup from '@/models/EmailClientGroup';
import { handleAuthError } from '@/lib/auth/permissions';
import { requireOrgEditor, withOrgScope } from '@/lib/org/context';

interface RouteParams {
  params: Promise<{
    groupId: string;
  }>;
}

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

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const { orgId, isDefaultOrg } = await requireOrgEditor();
    const { groupId } = await params;
    const body = await request.json();

    await connectDB();
    const existing = await EmailClientGroup.findOne(
      withOrgScope({ _id: groupId }, orgId, isDefaultOrg)
    );
    if (!existing) {
      return NextResponse.json({ error: 'Client group not found' }, { status: 404 });
    }

    if (typeof body.clientName === 'string' && body.clientName.trim()) {
      existing.clientName = body.clientName.trim();
    }
    if (body.description !== undefined) {
      existing.description = typeof body.description === 'string' ? body.description.trim() : undefined;
    }
    if (body.toEmails !== undefined) {
      const toEmails = parseEmailList(body.toEmails);
      if (toEmails.length === 0) {
        return NextResponse.json(
          { error: 'At least one valid To email address is required' },
          { status: 400 }
        );
      }
      existing.toEmails = toEmails;
    }
    if (body.ccEmails !== undefined) {
      existing.ccEmails = parseEmailList(body.ccEmails);
    }

    await existing.save();
    return NextResponse.json({ success: true, group: existing });
  } catch (error) {
    return handleAuthError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const { orgId, isDefaultOrg } = await requireOrgEditor();
    const { groupId } = await params;

    await connectDB();
    const deleted = await EmailClientGroup.findOneAndDelete(
      withOrgScope({ _id: groupId }, orgId, isDefaultOrg)
    );

    if (!deleted) {
      return NextResponse.json({ error: 'Client group not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleAuthError(error);
  }
}
