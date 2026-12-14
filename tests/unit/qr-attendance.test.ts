import { describe, it, expect } from 'vitest';
import {
  generateUniqueQrCode,
  buildQrPayload,
  generateQrDataUrl,
  parseScannedQrInput,
} from '../../src/lib/qr';
import { columnIndexToA1 } from '../../src/lib/google/sheets';

describe('QR Generation & Venue Attendance Helpers', () => {
  it('generates a unique QR code tied to registrationId', () => {
    const code1 = generateUniqueQrCode('REG-TEST-001');
    const code2 = generateUniqueQrCode('REG-TEST-001');

    expect(code1).toMatch(/^QR-REG-TEST-001-[A-Z0-9]{4}$/);
    expect(code2).toMatch(/^QR-REG-TEST-001-[A-Z0-9]{4}$/);
  });

  it('builds compact QR payload with entered details and parses it back', () => {
    const payload = buildQrPayload({
      qrCode: 'QR-REG-TEST-001-ABCD',
      registrationId: 'REG-TEST-001',
      eventName: 'BANDHAN 13.2',
      totalTickets: 3,
      data: {
        name: 'Sowmiya',
        email: 'sowmiya@example.com',
        kidsDetails: [{ name: 'Kid 1' }, { name: 'Kid 2' }],
      },
    });

    const parsed = parseScannedQrInput(payload);
    expect(parsed).toEqual({
      qrCode: 'QR-REG-TEST-001-ABCD',
      registrationId: 'REG-TEST-001',
    });
  });

  it('parses plain QR- and REG- codes', () => {
    expect(parseScannedQrInput('QR-REG-123-WXYZ')).toEqual({ qrCode: 'QR-REG-123-WXYZ' });
    expect(parseScannedQrInput('REG-123')).toEqual({ registrationId: 'REG-123' });
  });

  it('generates a PNG data URL for a QR payload', async () => {
    const dataUrl = await generateQrDataUrl('{"qrCode":"QR-1"}');
    expect(dataUrl.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('converts 0-based column indexes to A1 notation', () => {
    expect(columnIndexToA1(0)).toBe('A');
    expect(columnIndexToA1(25)).toBe('Z');
    expect(columnIndexToA1(26)).toBe('AA');
    expect(columnIndexToA1(27)).toBe('AB');
  });
});
