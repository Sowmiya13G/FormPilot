import { describe, it, expect } from 'vitest';
import { buildMimeMessage, DEFAULT_SENDER_EMAIL } from '../../src/lib/email/gmail';
import { buildEmailHtml } from '../../src/lib/email/template-builder';

describe('Email MIME & Template Builder', () => {
  it('defaults From header to sowmiyag13.doodleblue@gmail.com and includes Cc header when provided', () => {
    const mime = buildMimeMessage({
      to: 'client1@example.com, client2@example.com',
      cc: ['manager@example.com', 'ops@example.com'],
      subject: 'BANDHAN 13.2 EDM',
      html: '<p>Hello</p>',
      text: 'Hello',
    });

    expect(DEFAULT_SENDER_EMAIL).toBe('sowmiyag13.doodleblue@gmail.com');
    expect(mime).toContain('To: client1@example.com, client2@example.com');
    expect(mime).toContain('Cc: manager@example.com, ops@example.com');
    expect(mime).toContain('From: sowmiyag13.doodleblue@gmail.com');
    expect(mime).toContain('\r\n\r\n--boundary_');
  });

  it('omits Cc header when no CC addresses are provided', () => {
    const mime = buildMimeMessage({
      to: 'client1@example.com',
      subject: 'Test',
      html: '<p>Hi</p>',
    });

    expect(mime).not.toContain('Cc:');
    expect(mime).toContain('From: sowmiyag13.doodleblue@gmail.com');
  });

  it('places intro body at top, poster below, and preserves signatureHtml as-is', () => {
    const sig = '<div class="gmail_signature"><b>Sowmiya G</b><br/>Vibration Events</div>';
    const html = buildEmailHtml({
      subject: 'Event EDM',
      body: 'Hi,\n\nPlease review the EDM.',
      registrationUrl: 'https://example.com/register/bandhan',
      bannerImageUrl: 'https://example.com/poster.png',
      signatureHtml: sig,
    });

    const bodyIndex = html.indexOf('Please review the EDM.');
    const posterIndex = html.indexOf('https://example.com/poster.png');
    const sigIndex = html.indexOf(sig);

    expect(bodyIndex).toBeGreaterThan(-1);
    expect(posterIndex).toBeGreaterThan(bodyIndex);
    expect(sigIndex).toBeGreaterThan(posterIndex);
  });

  it('normalizes registrationUrl without protocol to https:// for clickable poster links', () => {
    const html = buildEmailHtml({
      subject: 'Event EDM',
      body: 'Hello',
      registrationUrl: 'formpilot.sowmiyag13-doodleblue.workers.dev/register/bandhan',
      bannerImageUrl: 'https://example.com/poster.png',
    });

    expect(html).toContain(
      'href="https://formpilot.sowmiyag13-doodleblue.workers.dev/register/bandhan"'
    );
  });
});
