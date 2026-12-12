'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Mail,
  Send,
  Eye,
  Clock,
  Sparkles,
  ExternalLink,
  Users,
  Plus,
  Pencil,
  Trash2,
  Save,
  Code,
  Check,
  X,
  AlertTriangle,
} from 'lucide-react';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Textarea from '@/components/ui/Textarea';
import { IEmailCampaign, IEmailClientGroup, IRegistrationTemplate } from '@/types';
import { useToast } from '@/context/ToastContext';
import {
  createCampaign,
  createClientGroup,
  deleteClientGroup,
  fetchCampaigns,
  saveEmailSignature,
  sendCampaign,
  sendTestEmail,
  updateClientGroup,
} from './api';

interface EmailComposerClientProps {
  templates: IRegistrationTemplate[];
  initialCampaigns: IEmailCampaign[];
  initialClientGroups: IEmailClientGroup[];
  initialSelectedGroupId?: string;
  initialSignatureHtml: string;
  senderEmail: string;
  gmailConnected: boolean;
  connectedEmail?: string;
  siteUrl: string;
}

function parseEmailList(raw: string): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((e) => e.trim())
    .filter((e) => e.includes('@'));
}

export function EmailComposerClient({
  templates,
  initialCampaigns,
  initialClientGroups,
  initialSelectedGroupId,
  initialSignatureHtml,
  senderEmail,
  gmailConnected,
  connectedEmail,
  siteUrl,
}: EmailComposerClientProps) {
  const { toast } = useToast();
  const [selectedTemplateId, setSelectedTemplateId] = useState(templates[0]?._id || '');
  const [subject, setSubject] = useState(
    templates[0] ? `Invitation: ${templates[0].eventName}` : 'Invitation to Register'
  );
  const [registrationUrl, setRegistrationUrl] = useState(
    templates[0] ? `${siteUrl}/register/${templates[0].slug}` : `${siteUrl}/register`
  );
  const [bannerImageUrl, setBannerImageUrl] = useState(
    templates[0]?.theme?.bannerImageUrl ||
      'https://images.unsplash.com/photo-1511578314322-379afb476865?w=1200&auto=format&fit=crop&q=80'
  );
  const [fallbackText, setFallbackText] = useState('Register for Event');
  const [body, setBody] = useState(
    `Hi,\n\nPlease find the event registration details below. Kindly submit your registration using the link/poster.\n\nPlease review and let me know if everything looks good.`
  );

  // Client Groups & To/CC state
  const preselectedGroup = initialClientGroups.find((g) => g._id === initialSelectedGroupId);
  const [clientGroups, setClientGroups] = useState<IEmailClientGroup[]>(initialClientGroups);
  const [selectedGroupId, setSelectedGroupId] = useState<string>(preselectedGroup?._id || '');
  const [toText, setToText] = useState(preselectedGroup ? preselectedGroup.toEmails.join(', ') : '');
  const [ccText, setCcText] = useState(
    preselectedGroup ? (preselectedGroup.ccEmails || []).join(', ') : ''
  );

  // Client Group manager form state
  const [showGroupForm, setShowGroupForm] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupName, setGroupName] = useState('');
  const [groupDescription, setGroupDescription] = useState('');
  const [groupToText, setGroupToText] = useState('');
  const [groupCcText, setGroupCcText] = useState('');
  const [isSavingGroup, setIsSavingGroup] = useState(false);

  // Signature state
  const [signatureHtml, setSignatureHtml] = useState(initialSignatureHtml);
  const [showRawSignatureHtml, setShowRawSignatureHtml] = useState(false);
  const [isSavingSignature, setIsSavingSignature] = useState(false);
  const signatureEditorRef = useRef<HTMLDivElement>(null);

  const [testEmail, setTestEmail] = useState(senderEmail);
  const [campaigns, setCampaigns] = useState<IEmailCampaign[]>(initialCampaigns);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [isDispatching, setIsDispatching] = useState(false);

  useEffect(() => {
    if (
      signatureEditorRef.current &&
      !showRawSignatureHtml &&
      signatureEditorRef.current.innerHTML !== signatureHtml
    ) {
      signatureEditorRef.current.innerHTML = signatureHtml;
    }
  }, [showRawSignatureHtml, signatureHtml]);

  const showNotification = (type: 'success' | 'error', message: string) => {
    toast[type](message);
  };

  const handleTemplateSelect = (templateId: string) => {
    setSelectedTemplateId(templateId);
    const tmpl = templates.find((t) => t._id === templateId);
    if (tmpl) {
      setSubject(`Invitation: ${tmpl.eventName}`);
      setRegistrationUrl(`${siteUrl}/register/${tmpl.slug}`);
      if (tmpl.theme?.bannerImageUrl) {
        setBannerImageUrl(tmpl.theme.bannerImageUrl);
      }
      setFallbackText(`Register for ${tmpl.eventName}`);
    }
  };

  const handleSelectClientGroup = (group: IEmailClientGroup) => {
    setSelectedGroupId(group._id);
    setToText(group.toEmails.join(', '));
    setCcText((group.ccEmails || []).join(', '));
    showNotification('success', `Loaded "${group.clientName}" To & CC recipients`);
  };

  const openNewGroupForm = () => {
    setEditingGroupId(null);
    setGroupName('');
    setGroupDescription('');
    setGroupToText(toText);
    setGroupCcText(ccText);
    setShowGroupForm(true);
  };

  const openEditGroupForm = (group: IEmailClientGroup) => {
    setEditingGroupId(group._id);
    setGroupName(group.clientName);
    setGroupDescription(group.description || '');
    setGroupToText(group.toEmails.join(', '));
    setGroupCcText((group.ccEmails || []).join(', '));
    setShowGroupForm(true);
  };

  const handleSaveClientGroup = async () => {
    const toEmails = parseEmailList(groupToText);
    const ccEmails = parseEmailList(groupCcText);

    if (!groupName.trim()) {
      showNotification('error', 'Client group name is required');
      return;
    }
    if (toEmails.length === 0) {
      showNotification('error', 'At least one valid To email is required');
      return;
    }

    setIsSavingGroup(true);
    try {
      if (editingGroupId) {
        const updated = await updateClientGroup(editingGroupId, {
          clientName: groupName.trim(),
          description: groupDescription.trim() || undefined,
          toEmails,
          ccEmails,
        });
        setClientGroups((prev) =>
          prev.map((g) => (g._id === updated._id ? updated : g))
        );
        if (selectedGroupId === updated._id) {
          setToText(updated.toEmails.join(', '));
          setCcText((updated.ccEmails || []).join(', '));
        }
        showNotification('success', `Updated client group "${updated.clientName}"`);
      } else {
        const created = await createClientGroup({
          clientName: groupName.trim(),
          description: groupDescription.trim() || undefined,
          toEmails,
          ccEmails,
        });
        setClientGroups((prev) =>
          [...prev, created].sort((a, b) => a.clientName.localeCompare(b.clientName))
        );
        setSelectedGroupId(created._id);
        setToText(created.toEmails.join(', '));
        setCcText((created.ccEmails || []).join(', '));
        showNotification('success', `Saved client group "${created.clientName}"`);
      }
      setShowGroupForm(false);
      setEditingGroupId(null);
    } catch (err) {
      showNotification(
        'error',
        err instanceof Error ? err.message : 'Failed to save client group'
      );
    } finally {
      setIsSavingGroup(false);
    }
  };

  const handleDeleteClientGroup = async (group: IEmailClientGroup) => {
    if (!confirm(`Delete client group "${group.clientName}"?`)) return;
    try {
      await deleteClientGroup(group._id);
      setClientGroups((prev) => prev.filter((g) => g._id !== group._id));
      if (selectedGroupId === group._id) {
        setSelectedGroupId('');
      }
      showNotification('success', `Deleted client group "${group.clientName}"`);
    } catch (err) {
      showNotification(
        'error',
        err instanceof Error ? err.message : 'Failed to delete client group'
      );
    }
  };

  const handleSaveSignature = async () => {
    setIsSavingSignature(true);
    try {
      const saved = await saveEmailSignature(signatureHtml);
      setSignatureHtml(saved);
      showNotification('success', 'Email signature saved for future emails');
    } catch (err) {
      showNotification(
        'error',
        err instanceof Error ? err.message : 'Failed to save signature'
      );
    } finally {
      setIsSavingSignature(false);
    }
  };

  const parsedTo = parseEmailList(toText);
  const parsedCc = parseEmailList(ccText);
  const selectedGroup = clientGroups.find((g) => g._id === selectedGroupId);

  const handleSendTest = async () => {
    if (!testEmail || !testEmail.includes('@')) {
      showNotification('error', 'Please enter a valid test recipient email address');
      return;
    }

    setIsSendingTest(true);
    try {
      const data = await sendTestEmail({
        testEmail,
        ccEmails: parsedCc,
        subject,
        body,
        registrationUrl,
        bannerImageUrl,
        fallbackText,
        signatureHtml: signatureHtml || undefined,
      });

      showNotification('success', data.message || `Test email dispatched to ${testEmail}`);
    } catch (err) {
      showNotification('error', err instanceof Error ? err.message : 'Failed to send test email');
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleDispatchCampaign = async () => {
    if (parsedTo.length === 0) {
      showNotification('error', 'Please provide at least one valid To email address');
      return;
    }

    const summaryText =
      parsedCc.length > 0
        ? `Send this email from ${senderEmail} to ${parsedTo.length} To recipient(s) and ${parsedCc.length} CC recipient(s)?`
        : `Send this email from ${senderEmail} to ${parsedTo.length} recipient(s)?`;

    if (!confirm(summaryText)) {
      return;
    }

    setIsDispatching(true);
    try {
      const campaignId = await createCampaign({
        subject,
        body,
        registrationUrl,
        bannerImageUrl,
        fallbackText,
        recipients: parsedTo,
        ccRecipients: parsedCc,
        clientGroupId: selectedGroup?._id,
        clientName: selectedGroup?.clientName,
        signatureHtml: signatureHtml || undefined,
      });

      const sendData = await sendCampaign(campaignId);

      showNotification(
        'success',
        `Email sent! Delivered: ${sendData.sentCount}, Failed: ${sendData.failedCount}`
      );
    } catch (err) {
      showNotification(
        'error',
        err instanceof Error ? err.message : 'Error sending email'
      );
    } finally {
      try {
        setCampaigns(await fetchCampaigns());
      } catch {
        // Ignore refresh error
      }
      setIsDispatching(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Mail className="w-6 h-6 text-blue-600" />
            Send Email &amp; Client Mailer
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Compose and send client emails directly from{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">{senderEmail}</span>.
            Sent emails sync to both your Gmail Sent folder and FormPilot history.
          </p>
        </div>
      </div>

      {/* Gmail Connection Banner */}
      {!gmailConnected ? (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 dark:text-amber-200 space-y-0.5">
              <p className="font-bold">Gmail is not connected yet — emails cannot be delivered.</p>
              <p className="text-amber-700 dark:text-amber-300">
                Set <code className="font-mono">GOOGLE_CLIENT_ID</code> &amp;{' '}
                <code className="font-mono">GOOGLE_CLIENT_SECRET</code> in{' '}
                <code className="font-mono">.env.local</code>, then connect{' '}
                <span className="font-semibold">{senderEmail}</span> in Settings.
              </p>
            </div>
          </div>
          <Link
            href="/settings"
            className="inline-flex items-center justify-center rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-3.5 py-2 shrink-0 transition"
          >
            Connect Gmail in Settings &rarr;
          </Link>
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-2.5 flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-200">
          <span>
            Gmail API connected as{' '}
            <span className="font-mono font-semibold">{connectedEmail || senderEmail}</span>
          </span>
          <Badge variant="success">Synced with Gmail Sent</Badge>
        </div>
      )}

      {/* Two Column Layout: Editor (Left) & Live Preview (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Editor Form Column */}
        <div className="lg:col-span-7 space-y-6">
          {/* Client To & CC Groups Card */}
          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                Client To / CC Groups
              </h3>
              <Button variant="outline" size="sm" onClick={openNewGroupForm}>
                <Plus className="w-3.5 h-3.5 mr-1" />
                New Client Group
              </Button>
            </div>

            {clientGroups.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">
                No client groups saved yet. Create a group to save To &amp; CC email lists per client and pick them in one click.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {clientGroups.map((group) => {
                  const isSelected = selectedGroupId === group._id;
                  return (
                    <div
                      key={group._id}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                        isSelected
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectClientGroup(group)}
                        className="flex items-center gap-1.5 hover:underline text-left"
                        title={`To: ${group.toEmails.join(', ')}${group.ccEmails?.length ? ` | CC: ${group.ccEmails.join(', ')}` : ''}`}
                      >
                        {isSelected && <Check className="w-3 h-3 text-blue-600" />}
                        <span>{group.clientName}</span>
                        <span className="text-[10px] opacity-70">
                          ({group.toEmails.length} To{group.ccEmails?.length ? ` / ${group.ccEmails.length} CC` : ''})
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditGroupForm(group)}
                        className="p-0.5 text-slate-400 hover:text-blue-600"
                        title="Edit group"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteClientGroup(group)}
                        className="p-0.5 text-slate-400 hover:text-rose-500"
                        title="Delete group"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {showGroupForm && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    {editingGroupId ? 'Edit Client Group' : 'Create Client Group'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowGroupForm(false)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <Input
                  label="Client Name"
                  required
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="e.g. Hitachi Energy / Wonderla"
                />
                <Input
                  label="Notes (Optional)"
                  value={groupDescription}
                  onChange={(e) => setGroupDescription(e.target.value)}
                  placeholder="e.g. Bandhan 13.2 stakeholders"
                />
                <Textarea
                  label="To Emails"
                  required
                  rows={2}
                  value={groupToText}
                  onChange={(e) => setGroupToText(e.target.value)}
                  placeholder="client1@company.com, client2@company.com"
                  className="text-xs font-mono"
                />
                <Textarea
                  label="CC Emails"
                  rows={2}
                  value={groupCcText}
                  onChange={(e) => setGroupCcText(e.target.value)}
                  placeholder="manager@company.com, team@company.com"
                  className="text-xs font-mono"
                />
                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowGroupForm(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleSaveClientGroup}
                    isLoading={isSavingGroup}
                  >
                    <Save className="w-3.5 h-3.5 mr-1" />
                    {editingGroupId ? 'Update Group' : 'Save Group'}
                  </Button>
                </div>
              </div>
            )}
          </Card>

          <Card className="p-6 space-y-5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 dark:border-slate-800 pb-2">
              Compose Email
            </h3>

            {/* Fixed Sender */}
            <div className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2 text-xs">
              <span className="font-semibold text-slate-500">From (Sender):</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {senderEmail}
              </span>
            </div>

            {/* To Recipients */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  To <span className="text-rose-500">*</span>
                </label>
                <Badge variant={parsedTo.length > 0 ? 'success' : 'default'}>
                  {parsedTo.length} To
                </Badge>
              </div>
              <Textarea
                rows={2}
                value={toText}
                onChange={(e) => setToText(e.target.value)}
                placeholder="Paste To emails separated by commas or newlines, or pick a client group above..."
                aria-label="To recipients"
                className="text-xs font-mono"
              />
            </div>

            {/* CC Recipients */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  CC
                </label>
                <Badge variant={parsedCc.length > 0 ? 'purple' : 'default'}>
                  {parsedCc.length} CC
                </Badge>
              </div>
              <Textarea
                rows={2}
                value={ccText}
                onChange={(e) => setCcText(e.target.value)}
                placeholder="Optional CC emails separated by commas or newlines..."
                aria-label="CC recipients"
                className="text-xs font-mono"
              />
            </div>

            {/* Template Selector */}
            <Select
              label="Link to Event Template"
              value={selectedTemplateId}
              onChange={(e) => handleTemplateSelect(e.target.value)}
            >
              {templates.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.eventName} ({t.slug})
                </option>
              ))}
            </Select>

            {/* Email Subject */}
            <Input
              label="Subject Line"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Wonderla BANDHAN 13.2 - Complete Your Registration"
              className="font-medium"
            />

            {/* Registration Destination URL */}
            <Input
              label="Registration Landing Page URL"
              required
              type="url"
              value={registrationUrl}
              onChange={(e) => setRegistrationUrl(e.target.value)}
              placeholder="https://..."
              className="font-mono"
            />

            {/* Banner / EDM Poster Image URL */}
            <Input
              label="EDM / Poster Image URL (Clickable)"
              type="url"
              value={bannerImageUrl}
              onChange={(e) => setBannerImageUrl(e.target.value)}
              placeholder="https://..."
            />

            {/* Fallback Alt Text */}
            <Input
              label="Poster Alt / Fallback Text"
              value={fallbackText}
              onChange={(e) => setFallbackText(e.target.value)}
              placeholder="Register for Event"
            />

            {/* Body */}
            <Textarea
              label="Email Body Text"
              required
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="leading-relaxed"
            />

            {/* Email Signature (Paste from Gmail as-is) */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                    Email Signature (Preserved As-Is)
                  </label>
                  <p className="text-[11px] text-slate-400">
                    Copy your signature from Gmail and paste it below to keep exact formatting, links, and logos.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRawSignatureHtml((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 px-2 py-1 rounded border border-slate-200 dark:border-slate-700"
                  >
                    <Code className="w-3 h-3" />
                    {showRawSignatureHtml ? 'Rich View' : 'HTML'}
                  </button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSaveSignature}
                    isLoading={isSavingSignature}
                  >
                    <Save className="w-3.5 h-3.5 mr-1" />
                    Save Signature
                  </Button>
                </div>
              </div>

              {showRawSignatureHtml ? (
                <Textarea
                  rows={4}
                  value={signatureHtml}
                  onChange={(e) => setSignatureHtml(e.target.value)}
                  placeholder="<div>Your HTML signature...</div>"
                  className="text-xs font-mono"
                />
              ) : (
                <div
                  ref={signatureEditorRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(e) => setSignatureHtml(e.currentTarget.innerHTML)}
                  className="min-h-[88px] max-h-60 overflow-y-auto rounded-lg border border-slate-300 dark:border-slate-700 bg-white text-slate-900 p-3 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              )}
            </div>

            {/* Test Send Section */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
                Send Test Email
              </span>
              <div className="flex items-center gap-2">
                <Input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder={senderEmail}
                  aria-label="Test email address"
                  containerClassName="flex-1"
                  className="px-3 py-1.5 text-xs"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSendTest}
                  isLoading={isSendingTest}
                  disabled={!testEmail.trim()}
                >
                  <Send className="w-3.5 h-3.5 mr-1 text-blue-600" />
                  Send Test
                </Button>
              </div>
            </div>

            {/* Dispatch Button */}
            <div className="pt-2">
              <Button
                variant="primary"
                size="lg"
                className="w-full font-bold shadow-md"
                onClick={handleDispatchCampaign}
                isLoading={isDispatching}
                disabled={parsedTo.length === 0}
              >
                <Sparkles className="w-4 h-4 mr-2" />
                Send Email ({parsedTo.length} To{parsedCc.length > 0 ? `, ${parsedCc.length} CC` : ''})
              </Button>
            </div>
          </Card>
        </div>

        {/* Live Visual Preview Column */}
        <div className="lg:col-span-5 sticky top-24 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-blue-600" />
              Live Email Client Preview
            </span>
            <span className="text-[11px] text-slate-400">Gmail / Desktop Inbox view</span>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-4 shadow-xl">
            {/* Headers preview */}
            <div className="bg-white dark:bg-slate-800 p-3 rounded-t-xl border-b border-slate-100 dark:border-slate-700 text-xs space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-slate-400 font-medium w-14 shrink-0">From:</span>
                <span className="font-mono text-slate-700 dark:text-slate-200 truncate">
                  {senderEmail}
                </span>
              </div>
              {parsedTo.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-slate-400 font-medium w-14 shrink-0">To:</span>
                  <span className="font-mono text-slate-700 dark:text-slate-200 truncate">
                    {parsedTo.join(', ')}
                  </span>
                </div>
              )}
              {parsedCc.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-slate-400 font-medium w-14 shrink-0">CC:</span>
                  <span className="font-mono text-slate-700 dark:text-slate-200 truncate">
                    {parsedCc.join(', ')}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-2 pt-0.5">
                <span className="text-slate-400 font-medium w-14 shrink-0">Subject:</span>
                <span className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                  {subject || 'No subject entered'}
                </span>
              </div>
            </div>

            {/* Email Card Simulation */}
            <div className="bg-white rounded-b-xl overflow-hidden shadow-xs p-5 space-y-5 text-slate-800">
              {/* Intro / Body Text at Top */}
              <div className="text-xs leading-relaxed whitespace-pre-wrap text-slate-800">
                {body}
              </div>

              {/* Centered Clickable EDM Poster */}
              {bannerImageUrl ? (
                <div className="flex justify-center pt-1">
                  <a
                    href={registrationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block relative group w-full max-w-[340px] rounded-2xl overflow-hidden shadow-md border border-slate-200"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={bannerImageUrl}
                      alt={fallbackText}
                      className="w-full h-auto block group-hover:opacity-95 transition"
                    />
                    <div className="absolute inset-0 bg-black/15 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                      <span className="bg-black/75 text-white text-[11px] font-semibold px-3 py-1.5 rounded-full flex items-center gap-1.5 shadow">
                        Open registration link <ExternalLink className="w-3 h-3" />
                      </span>
                    </div>
                  </a>
                </div>
              ) : (
                <div className="pt-2 text-center">
                  <a
                    href={registrationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block bg-blue-600 text-white font-bold text-xs py-2.5 px-6 rounded-lg shadow-sm hover:bg-blue-700 transition"
                  >
                    {fallbackText || 'Register Now'} &rarr;
                  </a>
                </div>
              )}

              {/* Saved Gmail Signature Preview */}
              {signatureHtml && signatureHtml.trim() !== '' && (
                <div
                  className="pt-4 border-t border-slate-200 text-xs text-slate-700 leading-normal"
                  dangerouslySetInnerHTML={{ __html: signatureHtml }}
                />
              )}

              <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-400 text-center">
                If the image does not open,{' '}
                <a
                  href={registrationUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 underline"
                >
                  click here to register
                </a>
                .
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Campaign History Table */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Sent Email History &amp; Dispatch Logs
            </h3>
          </div>
          <span className="text-xs text-slate-400">{campaigns.length} total emails</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-800/60 uppercase tracking-wider text-slate-400 font-semibold border-b border-slate-100 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3">Subject &amp; Client</th>
                <th className="px-4 py-3">From</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-center">To / CC</th>
                <th className="px-4 py-3 text-center">Delivered</th>
                <th className="px-4 py-3 text-center">Failed</th>
                <th className="px-4 py-3 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {campaigns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No emails dispatched yet.
                  </td>
                </tr>
              ) : (
                campaigns.map((c) => (
                  <tr key={String(c._id)} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {c.subject}
                      </div>
                      {c.clientName && (
                        <span className="inline-block mt-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-300">
                          {c.clientName}
                        </span>
                      )}
                      {c.status === 'FAILED' && c.errorDetails?.[0]?.error && (
                        <p className="mt-1 text-[11px] text-rose-500 line-clamp-2">
                          {c.errorDetails[0].error}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                      {c.sender || senderEmail}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          c.status === 'SENT'
                            ? 'success'
                            : c.status === 'SENDING'
                              ? 'warning'
                              : c.status === 'PARTIALLY_SENT'
                                ? 'purple'
                                : 'default'
                        }
                      >
                        {c.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-center font-mono">
                      {c.recipients?.length || 0} To
                      {c.ccRecipients?.length ? ` / ${c.ccRecipients.length} CC` : ''}
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-emerald-600 font-bold">
                      {c.sentCount || 0}
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-rose-500">
                      {c.failedCount || 0}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-400">
                      {new Date(c.createdAt).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export default EmailComposerClient;
