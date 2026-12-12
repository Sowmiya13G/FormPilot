import { NextRequest, NextResponse } from 'next/server';
import { DEFAULT_SENDER_EMAIL, sendEmailViaGmail } from '@/lib/email/gmail';
import connectDB from '@/lib/db/mongoose';
import SystemSetting from '@/models/SystemSetting';
import { buildEmailHtml, buildPlainTextFallback } from '@/lib/email/template-builder';
import { safeGoogleErrorMessage } from '@/lib/google/errors';
import { handleAuthError } from '@/lib/auth/permissions';
import { requireOrgEditor } from '@/lib/org/context';

export async function POST(request: NextRequest) {
  let orgId: string;
  try {
    const ctx = await requireOrgEditor();
    orgId = ctx.orgId;
  } catch (error) {
    return handleAuthError(error);
  }

  try {
    const body = await request.json();
    const {
      testEmail,
      ccEmails,
      subject,
      body: contentBody,
      registrationUrl,
      bannerImageUrl,
      fallbackText,
      signatureHtml,
    } = body;

    if (!testEmail || !testEmail.includes('@')) {
      return NextResponse.json(
        { error: 'Valid testEmail address is required.' },
        { status: 400 }
      );
    }

    if (!subject || !contentBody || !registrationUrl) {
      return NextResponse.json(
        { error: 'subject, body, and registrationUrl are required.' },
        { status: 400 }
      );
    }

    let resolvedSignatureHtml = typeof signatureHtml === 'string' ? signatureHtml : '';
    if (!resolvedSignatureHtml) {
      await connectDB();
      const sigSetting = await SystemSetting.findOne({
        orgId,
        key: 'emailSignatureHtml',
      }).lean();
      if (typeof sigSetting?.value === 'string') {
        resolvedSignatureHtml = sigSetting.value;
      }
    }

    const html = buildEmailHtml({
      subject,
      body: contentBody,
      registrationUrl,
      bannerImageUrl,
      fallbackText,
      signatureHtml: resolvedSignatureHtml || undefined,
    });

    const text = buildPlainTextFallback({
      subject,
      body: contentBody,
      registrationUrl,
    });

    const result = await sendEmailViaGmail(
      {
        to: testEmail,
        cc: Array.isArray(ccEmails) ? ccEmails : undefined,
        from: DEFAULT_SENDER_EMAIL,
        subject: `[Test] ${subject}`,
        html,
        text,
      },
      orgId
    );

    return NextResponse.json({
      success: true,
      message: `Test email sent successfully to ${testEmail}`,
      messageId: result.messageId,
    });
  } catch (err) {
    console.error(
      'Error sending test email:',
      safeGoogleErrorMessage(err, 'Failed to send test email')
    );
    return NextResponse.json(
      {
        error: safeGoogleErrorMessage(
          err,
          'Failed to send test email. Ensure your Gmail account is connected in Settings.'
        ),
      },
      { status: 500 }
    );
  }
}

