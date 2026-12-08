import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/db/mongoose';
import RegistrationTemplate from '@/models/RegistrationTemplate';
import { handleAuthError } from '@/lib/auth/permissions';
import { requireOrgEditor, withOrgScope } from '@/lib/org/context';
import { logAudit } from '@/lib/audit';
import mongoose from 'mongoose';

interface RouteParams {
  params: Promise<{
    templateId: string;
  }>;
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const { user: editor, orgId, isDefaultOrg } = await requireOrgEditor();
    const { templateId } = await params;
    await connectToDatabase();

    const isObjectId = mongoose.Types.ObjectId.isValid(templateId);
    const template = await RegistrationTemplate.findOne(
      withOrgScope(isObjectId ? { _id: templateId } : { slug: templateId }, orgId, isDefaultOrg)
    );

    if (!template) {
      return NextResponse.json(
        { success: false, error: 'Registration template not found' },
        { status: 404 }
      );
    }

    template.status = 'DRAFT';
    template.updatedBy = editor.email;
    await template.save();

    await logAudit({
      orgId,
      actor: editor.email,
      action: 'TEMPLATE_UNPUBLISHED',
      resourceType: 'RegistrationTemplate',
      resourceId: template._id.toString(),
      afterSummary: {
        eventName: template.eventName,
        slug: template.slug,
        status: 'DRAFT',
      },
    });

    return NextResponse.json({
      success: true,
      data: template,
      message: 'Template reverted to draft status',
    });
  } catch (error) {
    return handleAuthError(error);
  }
}

