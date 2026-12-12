import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db/mongoose';
import EmailCampaign from '@/models/EmailCampaign';
import { handleAuthError } from '@/lib/auth/permissions';
import { requireOrgContext, requireOrgEditor, withOrgScope } from '@/lib/org/context';
import { SessionUser } from '@/types';
import { DEFAULT_SENDER_EMAIL } from '@/lib/email/gmail';

export async function GET() {
  let orgId: string;
  let isDefaultOrg: boolean;
  try {
    ({ orgId, isDefaultOrg } = await requireOrgContext());
  } catch (error) {
    return handleAuthError(error);
  }

  try {
    await connectDB();
    const campaigns = await EmailCampaign.find(withOrgScope({}, orgId, isDefaultOrg))
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return NextResponse.json({ campaigns });
  } catch (err) {
    console.error('Error fetching email campaigns:', err);
    return NextResponse.json(
      { error: 'Failed to retrieve campaigns' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  let user: SessionUser;
  let orgId: string;
  try {
    const context = await requireOrgEditor();
    user = context.user;
    orgId = context.orgId;
  } catch (error) {
    return handleAuthError(error);
  }

  try {
    const body = await request.json();
    const {
      subject,
      body: contentBody,
      registrationUrl,
      bannerImageUrl,
      fallbackText,
      recipients,
      ccRecipients,
      clientGroupId,
      clientName,
      signatureHtml,
    } = body;

    if (!subject?.trim()) {
      return NextResponse.json({ error: 'Subject is required' }, { status: 400 });
    }

    if (!contentBody?.trim()) {
      return NextResponse.json({ error: 'Email body is required' }, { status: 400 });
    }

    if (!registrationUrl?.trim()) {
      return NextResponse.json({ error: 'Registration URL is required' }, { status: 400 });
    }

    const recipientList: string[] = Array.isArray(recipients)
      ? recipients
      : typeof recipients === 'string'
      ? recipients.split(/[\n,;]+/).map((e: string) => e.trim()).filter((e: string) => e.includes('@'))
      : [];

    if (recipientList.length === 0) {
      return NextResponse.json(
        { error: 'Please provide at least one valid recipient email address' },
        { status: 400 }
      );
    }

    const ccList: string[] = Array.isArray(ccRecipients)
      ? ccRecipients
      : typeof ccRecipients === 'string'
      ? ccRecipients.split(/[\n,;]+/).map((e: string) => e.trim()).filter((e: string) => e.includes('@'))
      : [];

    await connectDB();

    const campaign = await EmailCampaign.create({
      orgId,
      subject: subject.trim(),
      body: contentBody,
      registrationUrl: registrationUrl.trim(),
      bannerImageUrl: bannerImageUrl?.trim() || undefined,
      fallbackText: fallbackText?.trim() || undefined,
      recipients: recipientList,
      ccRecipients: ccList,
      clientGroupId: typeof clientGroupId === 'string' && clientGroupId.trim() ? clientGroupId.trim() : undefined,
      clientName: typeof clientName === 'string' && clientName.trim() ? clientName.trim() : undefined,
      signatureHtml: typeof signatureHtml === 'string' ? signatureHtml : undefined,
      sender: DEFAULT_SENDER_EMAIL,
      status: 'DRAFT',
      createdBy: user.email,
    });

    return NextResponse.json(
      {
        success: true,
        campaign,
        message: 'Campaign draft created successfully.',
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Error creating email campaign draft:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create campaign' },
      { status: 500 }
    );
  }
}

