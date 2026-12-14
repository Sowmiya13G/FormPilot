import QRCode from 'qrcode';

export interface QrPassPayload {
  qrCode: string;
  registrationId: string;
  eventName: string;
  totalTickets?: number;
  details: Record<string, unknown>;
}

/**
 * Generates a unique QR pass code tied to a registration ID.
 */
export function generateUniqueQrCode(registrationId: string): string {
  const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `QR-${registrationId}-${randomSuffix}`;
}

/**
 * Builds the JSON payload encoded inside the QR image with entered details + unique code.
 */
export function buildQrPayload(params: {
  qrCode: string;
  registrationId: string;
  eventName: string;
  totalTickets?: number;
  data?: Record<string, unknown>;
}): string {
  const raw = params.data || {};
  const details: Record<string, unknown> = {};

  for (const [k, v] of Object.entries(raw)) {
    if (v === undefined || v === null || v === '') continue;
    // Keep QR payload compact and scannable on mobile cameras
    if (typeof v === 'string' && v.length > 120) {
      details[k] = v.slice(0, 120);
    } else if (!Array.isArray(v)) {
      details[k] = v;
    } else {
      details[k] = v.length;
    }
  }

  const payload: QrPassPayload = {
    qrCode: params.qrCode,
    registrationId: params.registrationId,
    eventName: params.eventName,
    totalTickets: params.totalTickets,
    details,
  };

  return JSON.stringify(payload);
}

/**
 * Renders a QR code PNG data URL for browser display & download.
 */
export async function generateQrDataUrl(payload: string): Promise<string> {
  return QRCode.toDataURL(payload, {
    width: 320,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#1e1b4b',
      light: '#ffffff',
    },
  });
}

/**
 * Parses a scanned QR string (either JSON payload or plain QR-/REG- code).
 */
export function parseScannedQrInput(rawInput: string): {
  qrCode?: string;
  registrationId?: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) return {};

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<QrPassPayload>;
      return {
        qrCode: typeof parsed.qrCode === 'string' ? parsed.qrCode.trim() : undefined,
        registrationId:
          typeof parsed.registrationId === 'string' ? parsed.registrationId.trim() : undefined,
      };
    } catch {
      // Fall through to plain code handling
    }
  }

  if (trimmed.startsWith('QR-')) {
    return { qrCode: trimmed };
  }
  if (trimmed.startsWith('REG-')) {
    return { registrationId: trimmed };
  }

  return { qrCode: trimmed, registrationId: trimmed };
}
