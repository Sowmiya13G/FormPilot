import { apiRequest } from '@/lib/api/client';

export interface IntegrationTestResult {
  success?: boolean;
  message?: string;
  email?: string;
  services?: {
    drive?: IntegrationTestResult;
    sheets?: IntegrationTestResult;
    gmail?: IntegrationTestResult;
  };
}

export interface SaveSettingsPayload {
  settings: {
    PUBLIC_API_URL: string;
    UPLOAD_MAX_MB: number;
    ALLOWED_FILE_TYPES: string;
    EMAIL_SIGNATURE: string;
  };
  googleConfig: {
    rootDriveFolderId: string;
    defaultSpreadsheetId: string;
    defaultSenderEmail: string;
  };
}

export async function runIntegrationTest(
  service: 'drive' | 'sheets' | 'gmail' | 'all',
  spreadsheetId: string
): Promise<IntegrationTestResult> {
  return apiRequest<IntegrationTestResult>(
    `/api/integrations/google/test?service=${service}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ spreadsheetId }),
    }
  );
}

export async function saveSettings(payload: SaveSettingsPayload): Promise<void> {
  await apiRequest('/api/settings', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
