import { NextRequest, NextResponse } from 'next/server';
import { sendCampaignViaGmail } from '@/lib/email/gmail';
import { safeGoogleErrorMessage } from '@/lib/google/errors';
import { handleAuthError } from '@/lib/auth/permissions';
import { requireOrgEditor } from '@/lib/org/context';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ campaignId: string }> }
) {
  let orgId: string;
  try {
    const ctx = await requireOrgEditor();
    orgId = ctx.orgId;
  } catch (error) {
    return handleAuthError(error);
  }

  try {
    const { campaignId } = await params;

    const result = await sendCampaignViaGmail(campaignId, orgId);

    if (result.sentCount === 0 && result.failedCount > 0) {
      const firstError =
        result.errors?.[0]?.error ||
        'Failed to dispatch email. Verify your Gmail connection in Settings.';
      return NextResponse.json(
        {
          ...result,
          success: false,
          error: firstError,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      message: `Campaign dispatch completed. Sent: ${result.sentCount}, Failed: ${result.failedCount}`,
      ...result,
    });
  } catch (err) {
    console.error(
      'Error dispatching email campaign:',
      safeGoogleErrorMessage(err, 'Failed to dispatch campaign')
    );
    return NextResponse.json(
      {
        error: safeGoogleErrorMessage(
          err,
          'Failed to dispatch campaign. Verify your Gmail connection in Settings.'
        ),
      },
      { status: 500 }
    );
  }
}

