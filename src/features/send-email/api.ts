import { apiRequest } from '@/lib/api/client';
import { IEmailCampaign } from '@/types';

export interface TestEmailPayload {
  testEmail: string;
  subject: string;
  body: string;
  registrationUrl: string;
  bannerImageUrl?: string;
  fallbackText?: string;
}

export interface CampaignPayload {
  subject: string;
  body: string;
  registrationUrl: string;
  bannerImageUrl?: string;
  fallbackText?: string;
  recipients: string[];
}

export interface CampaignSendResult {
  sentCount: number;
  failedCount: number;
}

export async function sendTestEmail(
  payload: TestEmailPayload
): Promise<{ message?: string }> {
  return apiRequest<{ message?: string }>('/api/email/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function createCampaign(payload: CampaignPayload): Promise<string> {
  const data = await apiRequest<{ campaign: { _id: string } }>('/api/email/campaigns', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  return data.campaign._id;
}

export async function sendCampaign(campaignId: string): Promise<CampaignSendResult> {
  return apiRequest<CampaignSendResult>(`/api/email/campaigns/${campaignId}/send`, {
    method: 'POST',
  });
}

export async function fetchCampaigns(): Promise<IEmailCampaign[]> {
  const data = await apiRequest<{ campaigns?: IEmailCampaign[] }>('/api/email/campaigns');
  return data.campaigns || [];
}
