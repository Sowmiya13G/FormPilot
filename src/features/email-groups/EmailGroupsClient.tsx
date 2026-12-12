'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Contact,
  Plus,
  Search,
  Pencil,
  Trash2,
  Mail,
  Save,
  X,
} from 'lucide-react';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import Input from '@/components/ui/Input';
import Textarea from '@/components/ui/Textarea';
import { IEmailClientGroup } from '@/types';
import { useToast } from '@/context/ToastContext';
import {
  createClientGroup,
  deleteClientGroup,
  updateClientGroup,
} from '@/features/send-email/api';

interface EmailGroupsClientProps {
  initialGroups: IEmailClientGroup[];
  defaultSenderEmail: string;
}

function parseEmailList(raw: string): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((e) => e.trim())
    .filter((e) => e.includes('@'));
}

export function EmailGroupsClient({
  initialGroups,
  defaultSenderEmail,
}: EmailGroupsClientProps) {
  const { toast } = useToast();
  const [groups, setGroups] = useState<IEmailClientGroup[]>(initialGroups);
  const [search, setSearch] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [clientName, setClientName] = useState('');
  const [description, setDescription] = useState('');
  const [toText, setToText] = useState('');
  const [ccText, setCcText] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter(
      (g) =>
        g.clientName.toLowerCase().includes(q) ||
        (g.description || '').toLowerCase().includes(q) ||
        g.toEmails.some((e) => e.toLowerCase().includes(q)) ||
        (g.ccEmails || []).some((e) => e.toLowerCase().includes(q))
    );
  }, [groups, search]);

  const openNewForm = () => {
    setEditingId(null);
    setClientName('');
    setDescription('');
    setToText('');
    setCcText('');
    setShowForm(true);
  };

  const openEditForm = (group: IEmailClientGroup) => {
    setEditingId(group._id);
    setClientName(group.clientName);
    setDescription(group.description || '');
    setToText(group.toEmails.join(', '));
    setCcText((group.ccEmails || []).join(', '));
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const toEmails = parseEmailList(toText);
    const ccEmails = parseEmailList(ccText);

    if (!clientName.trim()) {
      toast.error('Client name is required');
      return;
    }
    if (toEmails.length === 0) {
      toast.error('Please enter at least one valid To email address');
      return;
    }

    setIsSaving(true);
    try {
      if (editingId) {
        const updated = await updateClientGroup(editingId, {
          clientName: clientName.trim(),
          description: description.trim() || undefined,
          toEmails,
          ccEmails,
        });
        setGroups((prev) => prev.map((g) => (g._id === updated._id ? updated : g)));
        toast.success(`Updated email group "${updated.clientName}"`);
      } else {
        const created = await createClientGroup({
          clientName: clientName.trim(),
          description: description.trim() || undefined,
          toEmails,
          ccEmails,
        });
        setGroups((prev) =>
          [...prev, created].sort((a, b) => a.clientName.localeCompare(b.clientName))
        );
        toast.success(`Created email group "${created.clientName}"`);
      }
      setShowForm(false);
      setEditingId(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save email group');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (group: IEmailClientGroup) => {
    if (!confirm(`Delete email group "${group.clientName}"?`)) return;
    try {
      await deleteClientGroup(group._id);
      setGroups((prev) => prev.filter((g) => g._id !== group._id));
      toast.success(`Deleted email group "${group.clientName}"`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete email group');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Contact className="w-6 h-6 text-blue-600" />
            Client Email Groups
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage To &amp; CC email lists for every client. Default sender:{' '}
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
              {defaultSenderEmail}
            </span>
          </p>
        </div>

        <Button variant="primary" onClick={openNewForm}>
          <Plus className="w-4 h-4 mr-1.5" />
          Create Email Group
        </Button>
      </div>

      {/* Create / Edit Form */}
      {showForm && (
        <Card className="p-6 border-blue-200 dark:border-blue-900">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingId ? 'Edit Client Email Group' : 'New Client Email Group'}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Client Name"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Hitachi Energy / Wonderla"
              />
              <Input
                label="Notes / Event Reference (Optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Bandhan 13.2 primary stakeholders"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Textarea
                label="To Emails"
                required
                rows={3}
                value={toText}
                onChange={(e) => setToText(e.target.value)}
                placeholder="client1@company.com, client2@company.com"
                className="text-xs font-mono"
              />
              <Textarea
                label="CC Emails"
                rows={3}
                value={ccText}
                onChange={(e) => setCcText(e.target.value)}
                placeholder="manager@company.com, coordinator@company.com"
                className="text-xs font-mono"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={isSaving}>
                <Save className="w-4 h-4 mr-1.5" />
                {editingId ? 'Update Group' : 'Save Group'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Search & Table */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by client name or email..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <span className="text-xs text-slate-400">
            {filteredGroups.length} of {groups.length} client group(s)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-800/60 uppercase tracking-wider text-slate-400 font-semibold border-b border-slate-100 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">To Emails</th>
                <th className="px-4 py-3">CC Emails</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredGroups.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-slate-400">
                    {groups.length === 0
                      ? 'No client email groups yet. Click "Create Email Group" to add your first client.'
                      : 'No matching client groups found.'}
                  </td>
                </tr>
              ) : (
                filteredGroups.map((group) => (
                  <tr
                    key={group._id}
                    className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 align-top"
                  >
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {group.clientName}
                      </div>
                      {group.description && (
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {group.description}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {group.toEmails.map((email) => (
                          <Badge key={email} variant="default">
                            {email}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {group.ccEmails && group.ccEmails.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {group.ccEmails.map((email) => (
                            <Badge key={email} variant="purple">
                              {email}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/send-email?groupId=${group._id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-300 hover:bg-blue-100 font-medium transition"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          Send Email
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEditForm(group)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Edit group"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(group)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Delete group"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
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

export default EmailGroupsClient;
