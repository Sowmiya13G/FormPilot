import { apiRequest } from '@/lib/api/client';
import { IEmailCampaign, IEmailClientGroup } from '@/types';

export interface TestEmailPayload {
  testEmail: string;
  ccEmails?: string[];
  subject: string;
  body: string;
  registrationUrl: string;
  bannerImageUrl?: string;
  fallbackText?: string;
  signatureHtml?: string;
}

export interface CampaignPayload {
  subject: string;
  body: string;
  registrationUrl: string;
  bannerImageUrl?: string;
  fallbackText?: string;
  recipients: string[];
  ccRecipients?: string[];
  clientGroupId?: string;
  clientName?: string;
  signatureHtml?: string;
}

export interface ClientGroupPayload {
  clientName: string;
  description?: string;
  toEmails: string[];
  ccEmails: string[];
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

export async function fetchClientGroups(): Promise<IEmailClientGroup[]> {
  const data = await apiRequest<{ groups?: IEmailClientGroup[] }>('/api/email/client-groups');
  return data.groups || [];
}

export async function createClientGroup(payload: ClientGroupPayload): Promise<IEmailClientGroup> {
  const data = await apiRequest<{ group: IEmailClientGroup }>('/api/email/client-groups', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return data.group;
}

export async function updateClientGroup(
  groupId: string,
  payload: Partial<ClientGroupPayload>
): Promise<IEmailClientGroup> {
  const data = await apiRequest<{ group: IEmailClientGroup }>(
    `/api/email/client-groups/${groupId}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
  return data.group;
}

export async function deleteClientGroup(groupId: string): Promise<void> {
  await apiRequest<{ success: boolean }>(`/api/email/client-groups/${groupId}`, {
    method: 'DELETE',
  });
}

export async function saveEmailSignature(signatureHtml: string): Promise<string> {
  const data = await apiRequest<{ signatureHtml: string }>('/api/email/signature', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ signatureHtml }),
  });
  return data.signatureHtml;
}
