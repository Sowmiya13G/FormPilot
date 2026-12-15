import { gmail as googleGmail } from '@googleapis/gmail';
import { oauth2 as googleOauth2 } from '@googleapis/oauth2';
import { getAuthenticatedGoogleClient } from '@/lib/google/auth';
import { safeGoogleErrorMessage } from '@/lib/google/errors';
import connectDB from '@/lib/db/mongoose';
import EmailCampaign from '@/models/EmailCampaign';
import SystemSetting from '@/models/SystemSetting';
import { buildEmailHtml, buildPlainTextFallback } from './template-builder';

export const DEFAULT_SENDER_EMAIL = 'sowmiyag13.doodleblue@gmail.com';

/**
 * Returns an authenticated Gmail API client
 */
export async function getGmailClient(orgId?: string) {
  const auth = await getAuthenticatedGoogleClient('gmail', orgId);
  return googleGmail({ version: 'v1', auth });
}

export interface SendSingleEmailOptions {
  to: string;
  cc?: string | string[];
  from?: string;
  subject: string;
  html: string;
  text?: string;
}

/**
 * Constructs an RFC 2822 formatted email message string
 */
export function buildMimeMessage(options: SendSingleEmailOptions): string {
  const boundary = `boundary_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const cleanSubject = options.subject.replace(/[\r\n]/g, '');
  const sender = (options.from || DEFAULT_SENDER_EMAIL).replace(/[\r\n]/g, '');
  const ccHeader = Array.isArray(options.cc)
    ? options.cc.map((e) => e.trim()).filter(Boolean).join(', ')
    : (options.cc || '').trim();

  const lines = [
    `To: ${options.to}`,
    ccHeader ? `Cc: ${ccHeader}` : null,
    `From: ${sender}`,
    `Subject: =?UTF-8?B?${Buffer.from(cleanSubject).toString('base64')}?=`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(options.text || 'Please view this email in an HTML-compatible client.').toString('base64'),
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(options.html).toString('base64'),
    '',
    `--${boundary}--`,
  ];

  return lines.filter((line): line is string => line !== null).join('\r\n');
}

/**
 * Sends a single email using the authenticated Gmail account
 */
export async function sendEmailViaGmail(
  options: SendSingleEmailOptions,
  orgId?: string
): Promise<{ messageId: string }> {
  const gmail = await getGmailClient(orgId);
  const mime = buildMimeMessage(options);
  const raw = Buffer.from(mime).toString('base64url');

  const res = await gmail.users.messages.send({
    userId: 'me',
    requestBody: {
      raw,
    },
  });

  return {
    messageId: res.data.id || '',
  };
}

/**
 * Dispatches an email campaign to all recipients individually
 */
export async function sendCampaignViaGmail(campaignId: string, orgId?: string) {
  await connectDB();

  const campaign = await EmailCampaign.findById(campaignId);
  if (!campaign) {
    throw new Error('Email campaign not found');
  }

  if (orgId && campaign.orgId && String(campaign.orgId) !== String(orgId)) {
    throw new Error('Email campaign not found');
  }

  campaign.status = 'SENDING';
  await campaign.save();

  let resolvedSignatureHtml = campaign.signatureHtml;
  if (!resolvedSignatureHtml) {
    const sigSetting = await SystemSetting.findOne({
      ...(orgId ? { orgId } : {}),
      key: 'emailSignatureHtml',
    }).lean();
    if (typeof sigSetting?.value === 'string') {
      resolvedSignatureHtml = sigSetting.value;
    }
  }

  // Generate HTML and plain text email content
  const htmlContent = buildEmailHtml({
    subject: campaign.subject,
    body: campaign.body,
    registrationUrl: campaign.registrationUrl,
    bannerImageUrl: campaign.bannerImageUrl,
    fallbackText: campaign.fallbackText,
    signatureHtml: resolvedSignatureHtml,
  });

  const textContent = buildPlainTextFallback({
    subject: campaign.subject,
    body: campaign.body,
    registrationUrl: campaign.registrationUrl,
  });

  const senderEmail = campaign.sender || DEFAULT_SENDER_EMAIL;
  const cleanToList = campaign.recipients.map((r) => r.trim()).filter((r) => r.includes('@'));
  const cleanCcList = (campaign.ccRecipients || [])
    .map((r) => r.trim())
    .filter((r) => r.includes('@'));

  let sent = 0;
  let failed = 0;
  const messageIds: string[] = [];
  const errors: Array<{ recipient: string; error: string; timestamp: Date }> = [];

  if (cleanCcList.length > 0 && cleanToList.length > 0) {
    // Client group send: send single email with To + Cc so all recipients share the thread
    try {
      const result = await sendEmailViaGmail(
        {
          to: cleanToList.join(', '),
          cc: cleanCcList,
          from: senderEmail,
          subject: campaign.subject,
          html: htmlContent,
          text: textContent,
        },
        orgId
      );
      sent = cleanToList.length;
      if (result.messageId) messageIds.push(result.messageId);
    } catch (err) {
      failed = cleanToList.length;
      const errMsg = safeGoogleErrorMessage(err, 'Send failed');
      errors.push({
        recipient: cleanToList.join(', '),
        error: errMsg,
        timestamp: new Date(),
      });
    }
  } else {
    for (const cleanEmail of cleanToList) {
      try {
        const result = await sendEmailViaGmail(
          {
            to: cleanEmail,
            from: senderEmail,
            subject: campaign.subject,
            html: htmlContent,
            text: textContent,
          },
          orgId
        );

        sent += 1;
        if (result.messageId) messageIds.push(result.messageId);

        // Brief delay between sends to respect Gmail API quotas
        await new Promise((resolve) => setTimeout(resolve, 250));
      } catch (err) {
        failed += 1;
        const errMsg = safeGoogleErrorMessage(err, 'Send failed');
        errors.push({
          recipient: cleanEmail,
          error: errMsg,
          timestamp: new Date(),
        });
      }
    }
  }

  campaign.sentCount = sent;
  campaign.failedCount = failed;
  campaign.providerMessageIds = messageIds;
  campaign.errorDetails = errors;
  campaign.sentAt = new Date();
  campaign.status = failed === 0 ? 'SENT' : sent > 0 ? 'PARTIALLY_SENT' : 'FAILED';

  await campaign.save();

  return {
    success: sent > 0,
    sentCount: sent,
    failedCount: failed,
    status: campaign.status,
    errors,
  };
}

/**
 * Tests Gmail connectivity and verifies the live token has gmail.send scope
 */
export async function testGmailConnection(orgId?: string): Promise<{
  success: boolean;
  message: string;
  email?: string;
}> {
  try {
    const auth = await getAuthenticatedGoogleClient('gmail', orgId);
    const { token } = await auth.getAccessToken();
    if (!token) {
      return {
        success: false,
        message: 'Failed to obtain a valid Gmail access token. Please reconnect Google Workspace.',
      };
    }

    const tokenInfo = await auth.getTokenInfo(token);
    const hasSendScope =
      tokenInfo.scopes?.includes('https://www.googleapis.com/auth/gmail.send') ||
      tokenInfo.scopes?.includes('https://mail.google.com/');

    if (!hasSendScope) {
      return {
        success: false,
        message:
          'Gmail send scope (gmail.send) was not granted. Please reconnect Google Workspace and approve "Send email on your behalf".',
      };
    }

    let email = tokenInfo.email;
    if (!email) {
      const oauth2 = googleOauth2({ version: 'v2', auth });
      const userInfo = await oauth2.userinfo.get();
      email = userInfo.data.email || undefined;
    }

    return {
      success: true,
      message: `Gmail API operational. Connected as: ${email || 'authenticated account'}`,
      email,
    };
  } catch (err) {
    return {
      success: false,
      message: safeGoogleErrorMessage(err, 'Gmail connection test failed'),
    };
  }
}

