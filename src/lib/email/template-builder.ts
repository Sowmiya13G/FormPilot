export interface EmailTemplateParams {
  subject: string;
  body: string;
  registrationUrl: string;
  bannerImageUrl?: string;
  fallbackText?: string;
  signatureHtml?: string;
  organizationName?: string;
}

export function normalizeHttpUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '#';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

/**
 * Builds responsive, cross-client HTML email template (Gmail, Outlook, Apple Mail)
 */
export function buildEmailHtml(params: EmailTemplateParams): string {
  const {
    subject,
    body,
    registrationUrl,
    bannerImageUrl,
    fallbackText = 'Register for the Event',
    signatureHtml,
    organizationName = 'FormPilot Event Management',
  } = params;
  const safeRegistrationUrl = normalizeHttpUrl(registrationUrl);

  // Format line breaks in body into HTML paragraphs if raw text
  const formattedBody = body.includes('<p>') || body.includes('<div>')
    ? body
    : body
        .split('\n\n')
        .map((paragraph) => `<p style="margin: 0 0 16px 0; line-height: 1.6;">${paragraph.replace(/\n/g, '<br />')}</p>`)
        .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #ffffff; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #ffffff; padding: 24px 16px;">
    <tr>
      <td align="left" style="color: #1e293b; font-size: 14px; line-height: 1.6;">
        <!-- Intro / Body Text -->
        <div style="max-width: 680px; margin: 0 0 24px 0;">
          ${formattedBody}
        </div>
      </td>
    </tr>
    ${
      bannerImageUrl
        ? `
    <tr>
      <td align="center" style="padding: 8px 0 24px 0;">
        <!-- Centered Clickable EDM Poster -->
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto;">
          <tr>
            <td align="center" style="padding: 0;">
              <a href="${escapeHtml(safeRegistrationUrl)}" target="_blank" rel="noopener noreferrer" style="display: block; text-decoration: none; border: 0; outline: none;">
                <img src="${escapeHtml(bannerImageUrl)}" alt="${escapeHtml(fallbackText)}" width="440" border="0" style="width: 100%; max-width: 440px; height: auto; display: block; border: 0; outline: none; text-decoration: none; border-radius: 14px;" />
              </a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    `
        : `
    <tr>
      <td align="center" style="padding: 16px 0 24px 0;">
        <a href="${escapeHtml(safeRegistrationUrl)}" target="_blank" rel="noopener noreferrer" style="display: inline-block; background-color: #2563eb; color: #ffffff; font-weight: 700; font-size: 14px; padding: 12px 28px; text-decoration: none; border-radius: 10px;">
          ${escapeHtml(fallbackText || 'Register Now')} &rarr;
        </a>
      </td>
    </tr>
    `
    }
    ${
      signatureHtml
        ? `
    <tr>
      <td align="left" style="padding-top: 16px; border-top: 1px solid #e2e8f0; color: #475569; font-size: 13px; line-height: 1.5;">
        ${signatureHtml}
      </td>
    </tr>
    `
        : ''
    }
    <tr>
      <td align="center" style="padding-top: 12px; color: #94a3b8; font-size: 11px;">
        <span>If the image does not open, <a href="${escapeHtml(safeRegistrationUrl)}" target="_blank" rel="noopener noreferrer" style="color: #2563eb; text-decoration: underline;">click here to register</a>. &bull; &copy; ${new Date().getFullYear()} ${escapeHtml(organizationName)}</span>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Builds plain-text fallback version for terminal or non-HTML email readers
 */
export function buildPlainTextFallback(params: EmailTemplateParams): string {
  const { subject, body, registrationUrl } = params;
  const cleanBody = body.replace(/<[^>]*>?/gm, '');

  return `${subject}\n\n${cleanBody}\n\nRegister here:\n${registrationUrl}\n\n--\nFormPilot Event Management`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

