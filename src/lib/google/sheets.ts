import { sheets as googleSheets } from '@googleapis/sheets';
import { getAuthenticatedGoogleClient } from '@/lib/google/auth';
import { findGoogleIntegration } from '@/lib/google/integration';
import { safeGoogleErrorMessage } from '@/lib/google/errors';
import { sanitizeForSheet, formatPhoneForSheet } from '@/lib/security/sanitize-sheet';
import { IRegistrationTemplate } from '@/types';
import { IRegistrationDocument } from '@/models/Registration';

/**
 * Returns an authenticated Google Sheets API client
 */
export async function getSheetsClient(orgId?: string) {
  const auth = await getAuthenticatedGoogleClient('sheets', orgId);
  return googleSheets({ version: 'v4', auth });
}

/**
 * Resolves the target sheet tab name; creates it if missing so range queries never fail.
 */
async function resolveTargetSheetTab(
  sheets: ReturnType<typeof googleSheets>,
  spreadsheetId: string,
  requestedTab: string
): Promise<string> {
  const meta = await sheets.spreadsheets.get({ spreadsheetId });
  const existingTitles = (meta.data.sheets || [])
    .map((s) => s.properties?.title)
    .filter((t): t is string => Boolean(t));

  if (existingTitles.includes(requestedTab)) {
    return requestedTab;
  }

  // Create the requested tab so subsequent range operations succeed
  try {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [{ addSheet: { properties: { title: requestedTab } } }],
      },
    });
    return requestedTab;
  } catch {
    return existingTitles[0] || requestedTab;
  }
}

/**
 * Fetches existing headers from Row 1 of a spreadsheet tab
 */
export async function fetchSheetHeaders(
  spreadsheetId: string,
  sheetTabId: string = 'Registrations',
  orgId?: string
): Promise<string[]> {
  const sheets = await getSheetsClient(orgId);
  const resolvedTab = await resolveTargetSheetTab(sheets, spreadsheetId, sheetTabId);
  const safeTab = resolvedTab.includes(' ') ? `'${resolvedTab}'` : resolvedTab;

  const response = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${safeTab}!1:1`,
  });

  const rows = response.data.values;
  if (!rows || rows.length === 0 || !rows[0]) {
    return [];
  }

  return (rows[0] as string[]).map((h) => String(h || '').trim());
}

/**
 * Synchronizes a single registration document into the target Google Sheet.
 * Respects column header matching by name and auto-appends missing headers.
 */
export async function syncRegistrationToSheet(
  template: IRegistrationTemplate,
  registration: IRegistrationDocument,
  orgId?: string
): Promise<{ success: boolean; updatedRange?: string }> {
  const scopedOrgId = orgId || template.orgId || registration.orgId;
  let spreadsheetId = template.spreadsheetId;
  const requestedTab = template.sheetTabId || 'Registrations';

  if (!spreadsheetId) {
    const integration = await findGoogleIntegration(scopedOrgId);
    spreadsheetId =
      integration?.config?.defaultSpreadsheetId || process.env.GOOGLE_SHEETS_DEFAULT_ID;
  }

  if (!spreadsheetId) {
    throw new Error('No Google Spreadsheet ID configured for this template or in global settings.');
  }

  const sheets = await getSheetsClient(scopedOrgId);
  const sheetTab = await resolveTargetSheetTab(sheets, spreadsheetId, requestedTab);
  const safeTab = sheetTab.includes(' ') ? `'${sheetTab}'` : sheetTab;

  // 1. Fetch existing headers from Row 1
  let existingHeaders: string[] = await fetchSheetHeaders(
    spreadsheetId,
    sheetTab,
    scopedOrgId
  ).catch(() => []);

  const templateMapping: Record<string, string> =
    template.sheetMapping instanceof Map
      ? Object.fromEntries(template.sheetMapping)
      : { ...(template.sheetMapping || {}) };

  const hasTicketFields = (template.fields || []).some((f) =>
    [
      'employeeticket',
      'employeeticketrequired',
      'spouseticket',
      'spouseticketrequired',
      'sectionticketsummary',
    ].includes(f.fieldKey.toLowerCase())
  );

  // Build mapping strictly from core metadata + this template's actual form fields
  const defaultMapping: Record<string, string> = {
    registrationId: 'Registration ID',
    eventName: 'Event Name',
    createdAt: 'Registration Date',
  };

  if (hasTicketFields) {
    defaultMapping.totalTickets = 'Total Tickets';
    defaultMapping.employeeTickets = 'Employee Tickets';
    defaultMapping.spouseTickets = 'Spouse Tickets';
    defaultMapping.kidsTickets = 'Kids Tickets';
  }

  if (template.qrGenerationNeeded || registration.qrCode) {
    defaultMapping.qrCode = 'QR Code';
    defaultMapping.attendanceStatus = 'Attendance Status';
    defaultMapping.checkedInAt = 'Checked In At';
  }

  for (const field of template.fields || []) {
    if (field.componentKey.startsWith('section') || field.componentKey === 'info') {
      continue;
    }
    defaultMapping[field.fieldKey] =
      templateMapping[field.fieldKey] || field.label || field.fieldKey;
  }

  for (const [k, v] of Object.entries(templateMapping)) {
    if (!defaultMapping[k]) {
      defaultMapping[k] = v;
    }
  }

  // 2. If row 1 is completely empty, initialize it with all mapped headers
  if (existingHeaders.length === 0) {
    const initialHeaders = Array.from(new Set(Object.values(defaultMapping)));
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${safeTab}!1:1`,
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: [initialHeaders],
      },
    });
    existingHeaders = initialHeaders;
  } else {
    // 3. Check for any mapped target headers that are not currently in row 1, and append to the right
    const neededHeaders = Array.from(new Set(Object.values(defaultMapping)));
    const missingHeaders = neededHeaders.filter((h) => !existingHeaders.includes(h));

    if (missingHeaders.length > 0) {
      // Write missing headers to the right of existing Row 1 columns (never values.append on 1:1, which inserts a new row)
      const startCol = columnIndexToA1(existingHeaders.length);
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: `${safeTab}!${startCol}1`,
        valueInputOption: 'USER_ENTERED',
        requestBody: {
          values: [missingHeaders],
        },
      });
      existingHeaders = [...existingHeaders, ...missingHeaders];
    }
  }

  // 4. Assemble row values strictly aligned with existingHeaders order
  const data = registration.data || {};
  const ticketSummary = registration.ticketSummary || {
    employeeTickets: 1,
    spouseTickets: 0,
    kidsTickets: 0,
    kidsAbove75cm: 0,
    kidsBelow75cm: 0,
    totalTickets: 1,
  };

  const rowValues: string[] = existingHeaders.map((header) => {
    // Check which field key maps to this header
    const mappedKey = Object.entries(defaultMapping).find(([, h]) => h === header)?.[0];

    // Priority 1: System & ticket metadata
    if (header === 'Registration ID' || mappedKey === 'registrationId') {
      return sanitizeForSheet(registration.registrationId);
    }
    if (header === 'Event Name' || mappedKey === 'eventName') {
      return sanitizeForSheet(registration.eventName);
    }
    if (header === 'Registration Date' || mappedKey === 'createdAt') {
      return sanitizeForSheet(new Date(registration.createdAt).toLocaleString('en-IN'));
    }
    if (header === 'Total Tickets' || mappedKey === 'totalTickets') {
      return String(ticketSummary.totalTickets ?? 1);
    }
    if (header === 'Employee Tickets' || mappedKey === 'employeeTickets') {
      return String(ticketSummary.employeeTickets ?? 1);
    }
    if (header === 'Spouse Tickets' || mappedKey === 'spouseTickets') {
      return String(ticketSummary.spouseTickets ?? 0);
    }
    if (header === 'Kids Tickets' || mappedKey === 'kidsTickets') {
      return String(ticketSummary.kidsTickets ?? 0);
    }
    if (header === 'QR Code' || mappedKey === 'qrCode') {
      return sanitizeForSheet(registration.qrCode || '');
    }
    if (header === 'Attendance Status' || mappedKey === 'attendanceStatus') {
      return sanitizeForSheet(registration.attendanceStatus || 'NOT_CHECKED_IN');
    }
    if (header === 'Checked In At' || mappedKey === 'checkedInAt') {
      return registration.checkedInAt
        ? sanitizeForSheet(new Date(registration.checkedInAt).toLocaleString('en-IN'))
        : '';
    }

    // Priority 2: Form field values
    const val = mappedKey ? data[mappedKey] : data[header];

    if (val !== undefined && val !== null) {
      // Format Indian phone numbers with leading quote
      if (mappedKey?.toLowerCase().includes('contact') || mappedKey?.toLowerCase().includes('phone') || mappedKey?.toLowerCase().includes('mobile')) {
        return formatPhoneForSheet(String(val));
      }

      // Format repeatable kids into a readable string
      if (mappedKey === 'kids' && Array.isArray(val)) {
        const formattedKids = (val as Array<Record<string, unknown>>)
          .map(
            (k, i) =>
              `Child ${i + 1}: ${k.childName || 'Child'} (Age: ${k.age}, Height: ${k.heightEligibility}, Ticket: ${k.ticketRequired})`
          )
          .join(' | ');
        return sanitizeForSheet(formattedKids);
      }

      return sanitizeForSheet(val);
    }

    return '';
  });

  // 5. Append row to Google Sheets
  const appendRes = await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `${safeTab}!A:A`,
    valueInputOption: 'USER_ENTERED',
    insertDataOption: 'INSERT_ROWS',
    requestBody: {
      values: [rowValues],
    },
  });

  return {
    success: true,
    updatedRange: appendRes.data.updates?.updatedRange || undefined,
  };
}

export function columnIndexToA1(index: number): string {
  let col = '';
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    col = String.fromCharCode(65 + rem) + col;
    n = Math.floor((n - 1) / 26);
  }
  return col;
}

/**
 * Updates an existing registration row in Google Sheets to mark venue attendance.
 */
export async function markAttendanceInSheet(
  template: IRegistrationTemplate,
  registration: IRegistrationDocument,
  orgId?: string
): Promise<{ success: boolean; updatedCells?: number; reason?: string }> {
  const scopedOrgId = orgId || template.orgId || registration.orgId;
  let spreadsheetId = template.spreadsheetId;
  const requestedTab = template.sheetTabId || 'Registrations';

  if (!spreadsheetId) {
    const integration = await findGoogleIntegration(scopedOrgId);
    spreadsheetId =
      integration?.config?.defaultSpreadsheetId || process.env.GOOGLE_SHEETS_DEFAULT_ID;
  }

  if (!spreadsheetId) {
    return { success: false, reason: 'No Google Spreadsheet ID configured' };
  }

  const sheets = await getSheetsClient(scopedOrgId);
  const sheetTab = await resolveTargetSheetTab(sheets, spreadsheetId, requestedTab);
  const safeTab = sheetTab.includes(' ') ? `'${sheetTab}'` : sheetTab;

  let headers: string[] = await fetchSheetHeaders(spreadsheetId, sheetTab, scopedOrgId).catch(
    () => [] as string[]
  );
  if (headers.length === 0) {
    return { success: false, reason: 'Target sheet tab has no header row' };
  }

  const requiredCols = ['Attendance Status', 'Checked In At'];
  const missingCols = requiredCols.filter((c) => !headers.includes(c));
  if (missingCols.length > 0) {
    const startCol = columnIndexToA1(headers.length);
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${safeTab}!${startCol}1`,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [missingCols] },
    });
    headers = [...headers, ...missingCols];
  }

  const regIdColIdx = headers.indexOf('Registration ID');
  const qrColIdx = headers.indexOf('QR Code');
  const attendanceColIdx = headers.indexOf('Attendance Status');
  const checkedInAtColIdx = headers.indexOf('Checked In At');

  if (regIdColIdx === -1 && qrColIdx === -1) {
    return { success: false, reason: 'Neither Registration ID nor QR Code column found in sheet' };
  }

  const allRowsRes = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${safeTab}!A:ZZ`,
  });
  const rows = (allRowsRes.data.values || []) as string[][];

  let targetRowNumber = -1;
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i] || [];
    const cellRegId = regIdColIdx >= 0 ? String(row[regIdColIdx] || '').trim() : '';
    const cellQrCode = qrColIdx >= 0 ? String(row[qrColIdx] || '').trim() : '';
    if (
      (registration.qrCode && cellQrCode === registration.qrCode) ||
      (registration.registrationId && cellRegId === registration.registrationId)
    ) {
      targetRowNumber = i + 1; // 1-based sheet row
      break;
    }
  }

  if (targetRowNumber === -1) {
    return { success: false, reason: 'Registration row not found in Google Sheet' };
  }

  const checkedInStr = sanitizeForSheet(
    new Date(registration.checkedInAt || new Date()).toLocaleString('en-IN')
  );
  const dataUpdates: Array<{ range: string; values: string[][] }> = [];

  if (attendanceColIdx >= 0) {
    dataUpdates.push({
      range: `${safeTab}!${columnIndexToA1(attendanceColIdx)}${targetRowNumber}`,
      values: [['CHECKED_IN']],
    });
  }
  if (checkedInAtColIdx >= 0) {
    dataUpdates.push({
      range: `${safeTab}!${columnIndexToA1(checkedInAtColIdx)}${targetRowNumber}`,
      values: [[checkedInStr]],
    });
  }

  if (dataUpdates.length > 0) {
    await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId,
      requestBody: {
        valueInputOption: 'USER_ENTERED',
        data: dataUpdates,
      },
    });
  }

  return { success: true, updatedCells: dataUpdates.length };
}

/**
 * Tests connection to a Google Spreadsheet
 */
export async function testSheetsConnection(spreadsheetId?: string, orgId?: string) {
  try {
    const sheets = await getSheetsClient(orgId);

    let targetId = spreadsheetId;
    if (!targetId) {
      const integration = await findGoogleIntegration(orgId);
      targetId = integration?.config?.defaultSpreadsheetId;
    }

    if (!targetId) {
      return {
        success: false,
        message: 'No Google Spreadsheet ID provided or configured to test.',
      };
    }

    const meta = await sheets.spreadsheets.get({ spreadsheetId: targetId });

    return {
      success: true,
      message: `Connected successfully to spreadsheet: "${meta.data.properties?.title || targetId}"`,
      spreadsheetTitle: meta.data.properties?.title || undefined,
    };
  } catch (err) {
    return {
      success: false,
      message: safeGoogleErrorMessage(err, 'Google Sheets API connection failed'),
    };
  }
}

