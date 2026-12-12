'use client';

import React, { useState } from 'react';
import {
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  Users,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Eye,
  X,
  Copy,
  Check,
  CalendarDays,
  ArrowLeft,
  ArrowRight,
  Ticket,
  Inbox,
  Loader2,
} from 'lucide-react';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { IRegistration, IRegistrationEventSummary, SyncStatus } from '@/types';
import { fetchRegistrations as fetchRegistrationsPage } from './api';
import { useToast } from '@/context/ToastContext';

interface RegistrationsClientProps {
  initialEvents: IRegistrationEventSummary[];
}

type EventTab = 'UPCOMING' | 'COMPLETED';

interface TableFilters {
  search: string;
  status: string;
  sheetsSyncStatus: string;
}

const DEFAULT_FILTERS: TableFilters = {
  search: '',
  status: 'All',
  sheetsSyncStatus: 'All',
};

function formatEventDate(value?: string): string {
  if (!value) return 'Date not set';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date not set';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(value?: string): string {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function dateValue(event: IRegistrationEventSummary): number | null {
  if (!event.eventDate) return null;
  const date = new Date(event.eventDate);
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

export function RegistrationsClient({ initialEvents }: RegistrationsClientProps) {
  const [events] = useState<IRegistrationEventSummary[]>(initialEvents);
  const [activeTab, setActiveTab] = useState<EventTab>(() =>
    initialEvents.some((event) => !event.isCompleted) ? 'UPCOMING' : 'COMPLETED'
  );

  const [selectedEvent, setSelectedEvent] = useState<IRegistrationEventSummary | null>(null);
  const [registrations, setRegistrations] = useState<IRegistration[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<TableFilters>(DEFAULT_FILTERS);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedRegistration, setSelectedRegistration] = useState<IRegistration | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const { toast } = useToast();

  const upcomingEvents = events
    .filter((event) => !event.isCompleted)
    .sort((a, b) => {
      const aDate = dateValue(a);
      const bDate = dateValue(b);
      if (aDate === null && bDate === null) return a.eventName.localeCompare(b.eventName);
      if (aDate === null) return 1;
      if (bDate === null) return -1;
      return aDate - bDate;
    });

  const completedEvents = events
    .filter((event) => event.isCompleted)
    .sort((a, b) => {
      const aDate = dateValue(a);
      const bDate = dateValue(b);
      if (aDate === null && bDate === null) return a.eventName.localeCompare(b.eventName);
      if (aDate === null) return 1;
      if (bDate === null) return -1;
      return bDate - aDate;
    });

  const totalRegistrations = events.reduce(
    (sum, event) => sum + event.registrationCount,
    0
  );

  const loadEventRegistrations = async (
    event: IRegistrationEventSummary,
    nextPage: number,
    nextFilters: TableFilters
  ) => {
    setIsLoading(true);
    try {
      const result = await fetchRegistrationsPage({
        page: nextPage,
        limit: 20,
        templateId: event.templateId,
        eventName: event.templateId ? undefined : event.eventName,
        search: nextFilters.search.trim() || undefined,
        status: nextFilters.status !== 'All' ? nextFilters.status : undefined,
        sheetsSyncStatus:
          nextFilters.sheetsSyncStatus !== 'All'
            ? nextFilters.sheetsSyncStatus
            : undefined,
      });
      setRegistrations(result.registrations);
      setTotal(result.total);
      setPage(nextPage);
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : 'Failed to load registrations');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenEvent = (event: IRegistrationEventSummary) => {
    setSelectedEvent(event);
    setFilters(DEFAULT_FILTERS);
    setRegistrations([]);
    setTotal(0);
    setPage(1);
    void loadEventRegistrations(event, 1, DEFAULT_FILTERS);
  };

  const handleBackToEvents = () => {
    setSelectedEvent(null);
    setRegistrations([]);
    setTotal(0);
    setPage(1);
    setFilters(DEFAULT_FILTERS);
  };

  const handleFilterChange = (key: keyof TableFilters, value: string) => {
    const next = { ...filters, [key]: value };
    setFilters(next);
    if (selectedEvent) {
      void loadEventRegistrations(selectedEvent, 1, next);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedEvent) {
      void loadEventRegistrations(selectedEvent, 1, filters);
    }
  };

  const handleCopyId = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getSyncBadge = (status: SyncStatus) => {
    switch (status) {
      case 'SYNCED':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CheckCircle2 className="w-3 h-3" />
            Synced
          </span>
        );
      case 'PENDING':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
            <Clock className="w-3 h-3" />
            Pending
          </span>
        );
      case 'FAILED':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertTriangle className="w-3 h-3" />
            Failed
          </span>
        );
      case 'SKIPPED':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
            Skipped
          </span>
        );
    }
  };

  const tabs: Array<{
    key: EventTab;
    label: string;
    icon: typeof Clock;
    events: IRegistrationEventSummary[];
  }> = [
    { key: 'UPCOMING', label: 'Upcoming', icon: Clock, events: upcomingEvents },
    { key: 'COMPLETED', label: 'Completed', icon: CheckCircle2, events: completedEvents },
  ];

  const visibleEvents = activeTab === 'UPCOMING' ? upcomingEvents : completedEvents;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {selectedEvent ? selectedEvent.eventName : 'Incoming Registrations'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {selectedEvent
              ? 'Registered attendee list, ticket allocation, and sync status for this event.'
              : 'Select an event to view its registered attendees and sync status.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedEvent ? (
            <Button variant="outline" size="sm" onClick={handleBackToEvents}>
              <ArrowLeft className="w-4 h-4 mr-1" />
              All Events
            </Button>
          ) : (
            <>
              <Badge variant="default" className="px-3 py-1 font-mono text-xs">
                {events.length} Events
              </Badge>
              <Badge variant="default" className="px-3 py-1 font-mono text-xs">
                {totalRegistrations} Registrations
              </Badge>
            </>
          )}
        </div>
      </div>

      {!selectedEvent ? (
        <>
          {/* Upcoming / Completed Tabs */}
          <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px transition-colors ${
                    isActive
                      ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                      : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                  <span
                    className={`text-[11px] font-bold px-1.5 py-0.5 rounded-full ${
                      isActive
                        ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {tab.events.length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Event Cards */}
          {visibleEvents.length === 0 ? (
            <Card className="p-12">
              <div className="text-center text-slate-400">
                <Inbox className="w-10 h-10 mx-auto mb-3 text-slate-300" />
                <p className="text-sm font-medium">
                  No {activeTab === 'UPCOMING' ? 'upcoming' : 'completed'} events with
                  registrations yet.
                </p>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {visibleEvents.map((event) => (
                <button
                  key={event.key}
                  type="button"
                  onClick={() => handleOpenEvent(event)}
                  className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm hover:shadow-md hover:border-blue-300 dark:hover:border-blue-800 transition-all"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                        {event.eventName}
                      </h3>
                      <span className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <CalendarDays className="w-3.5 h-3.5" />
                        {formatEventDate(event.eventDate)}
                      </span>
                    </div>
                    <Badge variant={event.isCompleted ? 'default' : 'success'}>
                      {event.isCompleted ? 'Completed' : 'Upcoming'}
                    </Badge>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-2 py-2">
                      <span className="block text-base font-bold text-slate-900 dark:text-white">
                        {event.registrationCount}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Registrations
                      </span>
                    </div>
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-2 py-2">
                      <span className="block text-base font-bold text-slate-900 dark:text-white">
                        {event.totalTickets}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Tickets
                      </span>
                    </div>
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-2 py-2">
                      <span className="block text-base font-bold text-amber-600 dark:text-amber-400">
                        {event.pendingCount}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Pending
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      Latest: {formatDateTime(event.latestRegistrationAt)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400">
                      View registrations
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          {/* Selected Event Summary */}
          <Card className="p-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <span className="text-[11px] font-medium text-slate-400 block">Event Date</span>
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  {formatEventDate(selectedEvent.eventDate)}
                </span>
              </div>
              <div>
                <span className="text-[11px] font-medium text-slate-400 block">Registrations</span>
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  {selectedEvent.registrationCount}
                </span>
              </div>
              <div>
                <span className="text-[11px] font-medium text-slate-400 block">Total Tickets</span>
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  {selectedEvent.totalTickets}
                </span>
              </div>
              <div>
                <span className="text-[11px] font-medium text-slate-400 block">Status</span>
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  {selectedEvent.isCompleted ? 'Completed' : 'Upcoming'}
                </span>
              </div>
            </div>
          </Card>

          {/* Filter and Search Bar */}
          <Card className="p-4">
            <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6 relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                  placeholder="Search by ID, Name, Email, Mobile..."
                  className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="md:col-span-3">
                <select
                  value={filters.sheetsSyncStatus}
                  onChange={(e) => handleFilterChange('sheetsSyncStatus', e.target.value)}
                  className="w-full py-2 px-3 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="All">All Sync Status</option>
                  <option value="SYNCED">Sheets: Synced</option>
                  <option value="PENDING">Sheets: Pending</option>
                  <option value="FAILED">Sheets: Failed</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <select
                  value={filters.status}
                  onChange={(e) => handleFilterChange('status', e.target.value)}
                  className="w-full py-2 px-3 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="All">All Statuses</option>
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="PENDING">Pending</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>

              <div className="md:col-span-1">
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  className="w-full"
                  isLoading={isLoading}
                >
                  <Filter className="w-4 h-4" />
                </Button>
              </div>
            </form>
          </Card>

          {/* Registrations Table */}
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-700 dark:text-slate-300">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="px-5 py-3.5">Registration ID</th>
                    <th className="px-5 py-3.5">Attendee</th>
                    <th className="px-5 py-3.5 text-center">Tickets</th>
                    <th className="px-5 py-3.5">Sheets Sync</th>
                    <th className="px-5 py-3.5">Drive Sync</th>
                    <th className="px-5 py-3.5">Submitted</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {isLoading ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                        <Loader2 className="w-6 h-6 mx-auto mb-2 animate-spin text-blue-600" />
                        Loading registrations...
                      </td>
                    </tr>
                  ) : registrations.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                        <FileText className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        No registrations found matching your query.
                      </td>
                    </tr>
                  ) : (
                    registrations.map((reg) => {
                      const attendeeName = String(
                        reg.data?.employeeName || reg.data?.name || 'Attendee'
                      );
                      const attendeeEmail = String(reg.data?.email || '-');
                      const attendeePhone = String(
                        reg.data?.contactNumber || reg.data?.mobile || ''
                      );

                      return (
                        <tr
                          key={reg.registrationId}
                          className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
                        >
                          <td className="px-5 py-3.5 whitespace-nowrap font-mono text-xs font-semibold text-slate-900 dark:text-white">
                            <div className="flex items-center gap-1.5">
                              <span>{reg.registrationId}</span>
                              <button
                                type="button"
                                onClick={() => handleCopyId(reg.registrationId)}
                                className="text-slate-400 hover:text-blue-600 transition"
                                title="Copy ID"
                              >
                                {copiedId === reg.registrationId ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </td>

                          <td className="px-5 py-3.5">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {attendeeName}
                            </div>
                            <div className="text-xs text-slate-400">
                              {attendeeEmail} {attendeePhone && `• ${attendeePhone}`}
                            </div>
                          </td>

                          <td className="px-5 py-3.5 text-center whitespace-nowrap">
                            <span
                              className="inline-flex items-center justify-center font-bold px-2.5 py-0.5 rounded-full text-xs bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
                              title={`Employee: ${reg.ticketSummary?.employeeTickets || 0}, Spouse: ${reg.ticketSummary?.spouseTickets || 0}, Kids: ${reg.ticketSummary?.kidsTickets || 0}`}
                            >
                              {reg.ticketSummary?.totalTickets ?? 1} Tickets
                            </span>
                          </td>

                          <td className="px-5 py-3.5 whitespace-nowrap">
                            {getSyncBadge(reg.sheetsSyncStatus)}
                          </td>

                          <td className="px-5 py-3.5 whitespace-nowrap">
                            {getSyncBadge(reg.driveSyncStatus)}
                          </td>

                          <td className="px-5 py-3.5 whitespace-nowrap text-xs text-slate-500">
                            {formatDateTime(String(reg.createdAt))}
                          </td>

                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedRegistration(reg)}
                              className="text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                              title="View Full Details"
                            >
                              <Eye className="w-4 h-4 mr-1" />
                              View
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            {!isLoading && total > 20 && (
              <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  Showing page {page} of {Math.ceil(total / 20)} ({total} registrations)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1 || isLoading}
                    onClick={() =>
                      selectedEvent &&
                      void loadEventRegistrations(selectedEvent, page - 1, filters)
                    }
                  >
                    <ChevronLeft className="w-4 h-4 mr-1" />
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page * 20 >= total || isLoading}
                    onClick={() =>
                      selectedEvent &&
                      void loadEventRegistrations(selectedEvent, page + 1, filters)
                    }
                  >
                    Next
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}
          </Card>

          {/* Summary strip */}
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Ticket className="w-3.5 h-3.5 text-blue-600" />
              {selectedEvent.totalTickets} tickets issued
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              {selectedEvent.confirmedCount} confirmed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              {selectedEvent.pendingCount} pending
            </span>
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
              {selectedEvent.rejectedCount} rejected
            </span>
          </div>
        </>
      )}

      {/* Registration Details Modal / Drawer */}
      {selectedRegistration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-3xl max-h-[90vh] rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
            {/* Topbar */}
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-6 py-4 bg-slate-50 dark:bg-slate-900 shrink-0">
              <div className="flex items-center gap-3">
                <span className="text-base font-bold text-slate-900 dark:text-white">
                  Registration Details
                </span>
                <span className="text-xs font-mono text-blue-600 dark:text-blue-400 font-bold bg-blue-50 dark:bg-blue-950 px-2 py-0.5 rounded">
                  {selectedRegistration.registrationId}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRegistration(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-6 space-y-6 overflow-y-auto">
              {/* Event & Summary Banner */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                <div>
                  <span className="text-xs font-medium text-slate-400 block">Event Name</span>
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {selectedRegistration.eventName}
                  </span>
                </div>
                <div>
                  <span className="text-xs font-medium text-slate-400 block">Status</span>
                  <span className="text-sm font-bold text-emerald-600">
                    {selectedRegistration.status}
                  </span>
                </div>
                <div>
                  <span className="text-xs font-medium text-slate-400 block">Submitted At</span>
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {new Date(selectedRegistration.createdAt).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {/* Ticket Breakdown Card */}
              <div className="p-4 rounded-xl border border-blue-100 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/30">
                <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 mb-3 flex items-center gap-1.5">
                  <Users className="w-4 h-4" />
                  Verified Ticket Allocation ({selectedRegistration.ticketSummary?.totalTickets || 1} Total)
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                    <span className="text-[11px] text-slate-400 block">Employee</span>
                    <span className="text-base font-bold text-slate-900 dark:text-white">
                      {selectedRegistration.ticketSummary?.employeeTickets || 0}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                    <span className="text-[11px] text-slate-400 block">Spouse</span>
                    <span className="text-base font-bold text-slate-900 dark:text-white">
                      {selectedRegistration.ticketSummary?.spouseTickets || 0}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                    <span className="text-[11px] text-slate-400 block">Kids</span>
                    <span className="text-base font-bold text-slate-900 dark:text-white">
                      {selectedRegistration.ticketSummary?.kidsTickets || 0}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                    <span className="text-[11px] text-slate-400 block">&gt; 75cm</span>
                    <span className="text-base font-bold text-slate-900 dark:text-white">
                      {selectedRegistration.ticketSummary?.kidsAbove75cm || 0}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                    <span className="text-[11px] text-slate-400 block">&lt; 75cm</span>
                    <span className="text-base font-bold text-slate-900 dark:text-white">
                      {selectedRegistration.ticketSummary?.kidsBelow75cm || 0}
                    </span>
                  </div>
                </div>
              </div>

              {/* Submitted Form Answers */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  Submitted Answers
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {Object.entries(selectedRegistration.data || {}).map(([key, val]) => {
                    if (key === 'kids') return null; // rendered separately below
                    return (
                      <div
                        key={key}
                        className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/40"
                      >
                        <span className="text-[11px] font-mono font-medium text-slate-400 uppercase block">
                          {key}
                        </span>
                        <span className="text-sm font-medium text-slate-900 dark:text-white">
                          {val !== undefined && val !== null ? String(val) : '-'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Children Attendees List if any */}
              {Array.isArray(selectedRegistration.data?.kids) &&
                (selectedRegistration.data.kids as Array<Record<string, unknown>>).length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                      Children Attendees
                    </h4>
                    <div className="space-y-2">
                      {(
                        selectedRegistration.data.kids as Array<Record<string, unknown>>
                      ).map((kid, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex items-center justify-between"
                        >
                          <div>
                            <span className="text-sm font-bold text-slate-900 dark:text-white block">
                              {String(kid.childName || `Child ${idx + 1}`)}
                            </span>
                            <span className="text-xs text-slate-500">
                              Age: {String(kid.age)} years &bull; Height:{' '}
                              {String(kid.heightEligibility)}
                            </span>
                          </div>
                          <span
                            className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                              kid.ticketRequired === 'Yes'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            Ticket: {String(kid.ticketRequired)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {/* Uploaded Files if any */}
              {selectedRegistration.files && selectedRegistration.files.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                    Attached Documents ({selectedRegistration.files.length})
                  </h4>
                  <div className="space-y-2">
                    {selectedRegistration.files.map((f, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/40 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2.5">
                          <FileText className="w-4 h-4 text-blue-600" />
                          <div>
                            <span className="text-xs font-semibold text-slate-900 dark:text-white block">
                              {f.originalFilename}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              Field: {f.fieldKey} &bull; {(f.size / 1024).toFixed(1)} KB
                            </span>
                          </div>
                        </div>
                        {f.driveViewUrl ? (
                          <a
                            href={f.driveViewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                          >
                            View in Drive <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-[11px] text-amber-600 font-medium">
                            Pending Drive Sync
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="border-t border-slate-100 dark:border-slate-800 px-6 py-3.5 bg-slate-50 dark:bg-slate-900 flex justify-end">
              <Button variant="outline" size="sm" onClick={() => setSelectedRegistration(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default RegistrationsClient;
