import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db/mongoose';
import SystemSetting from '@/models/SystemSetting';
import { handleAuthError } from '@/lib/auth/permissions';
import { requireOrgContext, requireOrgEditor, withOrgScope } from '@/lib/org/context';

const SIGNATURE_KEY = 'emailSignatureHtml';

export async function GET() {
  try {
    const { orgId, isDefaultOrg } = await requireOrgContext();
    await connectDB();

    const setting = await SystemSetting.findOne(
      withOrgScope({ key: SIGNATURE_KEY }, orgId, isDefaultOrg)
    ).lean();

    return NextResponse.json({
      success: true,
      signatureHtml: typeof setting?.value === 'string' ? setting.value : '',
    });
  } catch (error) {
    return handleAuthError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { user, orgId } = await requireOrgEditor();
    const body = await request.json();
    const signatureHtml = typeof body.signatureHtml === 'string' ? body.signatureHtml : '';

    await connectDB();

    await SystemSetting.findOneAndUpdate(
      { orgId, key: SIGNATURE_KEY },
      {
        $set: {
          orgId,
          key: SIGNATURE_KEY,
          value: signatureHtml,
          description: 'Default HTML email signature for outgoing emails',
          updatedBy: user.email,
        },
      },
      { upsert: true, new: true }
    );

    return NextResponse.json({
      success: true,
      signatureHtml,
      message: 'Email signature saved.',
    });
  } catch (error) {
    return handleAuthError(error);
  }
}
