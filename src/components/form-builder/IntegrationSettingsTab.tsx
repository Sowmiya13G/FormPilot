'use client';

import React, { useState } from 'react';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { ITemplateField } from '@/types';
import {
  HardDrive,
  Table,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  Code2,
  Copy,
  Check,
} from 'lucide-react';
import { useToast } from '@/context/ToastContext';

interface IntegrationSettingsTabProps {
  fields: ITemplateField[];
  driveFolderId: string;
  spreadsheetId: string;
  sheetTabId: string;
  sheetMapping: Record<string, string>;
  qrGenerationNeeded?: boolean;
  onChangeDriveFolderId: (id: string) => void;
  onChangeSpreadsheetId: (id: string) => void;
  onChangeSheetTabId: (name: string) => void;
  onChangeSheetMapping: (mapping: Record<string, string>) => void;
}

export function IntegrationSettingsTab({
  fields,
  driveFolderId,
  spreadsheetId,
  sheetTabId,
  sheetMapping,
  qrGenerationNeeded = false,
  onChangeDriveFolderId,
  onChangeSpreadsheetId,
  onChangeSheetTabId,
  onChangeSheetMapping,
}: IntegrationSettingsTabProps) {
  const [isFetchingHeaders, setIsFetchingHeaders] = useState(false);
  const [fetchedHeaders, setFetchedHeaders] = useState<string[]>([]);
  const [headerMessage, setHeaderMessage] = useState<string | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);
  const { toast } = useToast();

  const handleFetchHeaders = async () => {
    if (!spreadsheetId.trim()) return;
    setIsFetchingHeaders(true);
    setHeaderMessage(null);
    try {
      const res = await fetch(
        `/api/integrations/google/sheets/headers?spreadsheetId=${encodeURIComponent(
          spreadsheetId.trim()
        )}&sheetTabId=${encodeURIComponent(sheetTabId.trim() || 'Registrations')}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const count = data.headers?.length || 0;
      const msg = `Successfully fetched ${count} headers from Row 1.`;
      setFetchedHeaders(data.headers || []);
      setHeaderMessage(msg);
      toast.success(msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch headers';
      setHeaderMessage(msg);
      toast.error(msg);
    } finally {
      setIsFetchingHeaders(false);
    }
  };

  const handleMappingChange = (fieldKey: string, headerName: string) => {
    onChangeSheetMapping({
      ...sheetMapping,
      [fieldKey]: headerName,
    });
  };

  return (
    <div className="space-y-6">
      {/* Google Drive Configuration */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <HardDrive className="w-4 h-4 text-blue-600" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Google Drive Storage Destination
          </h3>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Event Subfolder ID
          </label>
          <input
            type="text"
            value={driveFolderId}
            onChange={(e) => onChangeDriveFolderId(e.target.value)}
            placeholder="e.g. 1a2B3c4D5e6F7g8H9i0J"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm font-mono text-slate-900 dark:text-white"
          />
          <p className="text-[11px] text-slate-400">
            Uploaded employee & spouse ID cards will be uploaded into this folder. If left blank, a folder named after this event will be created automatically under the configured root folder.
          </p>
        </div>
      </Card>

      {/* Google Sheets Configuration */}
      <Card className="p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <Table className="w-4 h-4 text-emerald-600" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Google Sheets Spreadsheet Synchronization
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-6 space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Spreadsheet ID (Optional — defaults to Settings)
            </label>
            <input
              type="text"
              value={spreadsheetId}
              onChange={(e) => onChangeSpreadsheetId(e.target.value)}
              placeholder="Leave blank to use Default Spreadsheet ID from Settings"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm font-mono text-slate-900 dark:text-white"
            />
          </div>

          <div className="md:col-span-4 space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Sheet Tab Name
            </label>
            <input
              type="text"
              value={sheetTabId}
              onChange={(e) => onChangeSheetTabId(e.target.value)}
              placeholder="Registrations"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="md:col-span-2">
            <Button
              type="button"
              variant="outline"
              size="md"
              className="w-full text-xs font-semibold"
              disabled={!spreadsheetId.trim() || isFetchingHeaders}
              isLoading={isFetchingHeaders}
              onClick={handleFetchHeaders}
              title="Fetch existing column headers from Row 1"
            >
              <RefreshCw className="w-3.5 h-3.5 mr-1" />
              Fetch Headers
            </Button>
          </div>
        </div>

        {headerMessage && (
          <div className="text-xs flex items-center gap-1.5 p-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-900">
            <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>{headerMessage}</span>
          </div>
        )}

        {/* Dynamic Column Mapping Matrix */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Form Field to Sheet Header Column Mappings
            </span>
            <span className="text-[11px] text-slate-400">
              Matched strictly by header name in Row 1
            </span>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
            {fields.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No fields added to this form yet.
              </div>
            ) : (
              fields.map((f) => {
                const currentMapped = sheetMapping[f.fieldKey] || f.label || f.fieldKey;

                return (
                  <div
                    key={f.fieldKey}
                    className="p-3 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {f.label || f.fieldKey}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        ({f.fieldKey})
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        type="text"
                        list="fetched-headers-list"
                        value={currentMapped}
                        onChange={(e) => handleMappingChange(f.fieldKey, e.target.value)}
                        placeholder="Sheet Column Header"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-white w-56 font-medium"
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Values beginning with <code>=</code>, <code>+</code>, <code>-</code>, or <code>@</code> are automatically escaped with an apostrophe to prevent spreadsheet formula injection.
            </span>
          </div>

          {fetchedHeaders.length > 0 && (
            <datalist id="fetched-headers-list">
              {fetchedHeaders.map((h, i) => (
                <option key={i} value={h} />
              ))}
            </datalist>
          )}
        </div>
      </Card>

      {/* Google Apps Script Generator for Target Sheet */}
      <Card className="p-6 space-y-4">
        {(() => {
          const targetTab = (sheetTabId || 'Registrations').trim();
          const hasTicketFields = fields.some((f) =>
            [
              'employeeticket',
              'employeeticketrequired',
              'spouseticket',
              'spouseticketrequired',
              'sectionticketsummary',
            ].includes(f.fieldKey.toLowerCase())
          );
          const formHeaders = fields
            .filter((f) => !f.componentKey.startsWith('section') && f.componentKey !== 'info')
            .map((f) => sheetMapping[f.fieldKey] || f.label || f.fieldKey);
          const allHeaders = Array.from(
            new Set([
              'Registration ID',
              'Event Name',
              'Registration Date',
              ...(hasTicketFields ? ['Total Tickets'] : []),
              ...(qrGenerationNeeded
                ? ['QR Code', 'Attendance Status', 'Checked In At']
                : []),
              ...formHeaders,
            ])
          );

          const appsScriptCode = `/**
 * FormPilot Google Sheet Setup Script
 * Open your Google Sheet -> Extensions -> Apps Script -> Paste & Run setupSheet()
 */
function setupSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tabName = ${JSON.stringify(targetTab)};
  var sheet = ss.getSheetByName(tabName) || ss.insertSheet(tabName);

  var headers = ${JSON.stringify(allHeaders, null, 2)};

  var lastCol = sheet.getLastColumn();
  var existingHeaders = lastCol > 0
    ? sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function(h) { return String(h).trim(); })
    : [];

  if (existingHeaders.length === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else {
    var missing = headers.filter(function(h) { return existingHeaders.indexOf(h) === -1; });
    if (missing.length > 0) {
      sheet.getRange(1, lastCol + 1, 1, missing.length).setValues([missing]);
    }
  }

  var finalColCount = sheet.getLastColumn();
  var headerRange = sheet.getRange(1, 1, 1, finalColCount);
  headerRange.setFontWeight('bold');
  headerRange.setBackground('#54258b');
  headerRange.setFontColor('#ffffff');
  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, finalColCount);
}`;

          const handleCopyScript = async () => {
            try {
              await navigator.clipboard.writeText(appsScriptCode);
              setCopiedScript(true);
              toast.success('Google Apps Script copied to clipboard');
              setTimeout(() => setCopiedScript(false), 2500);
            } catch {
              toast.error('Failed to copy script');
            }
          };

          return (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-purple-600" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Google Sheet Apps Script (`Code.gs`)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Paste in your Google Sheet under <strong>Extensions → Apps Script</strong> and run{' '}
                      <code>setupSheet()</code> to create &amp; format all {allHeaders.length} columns.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleCopyScript()}
                >
                  {copiedScript ? (
                    <>
                      <Check className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 mr-1" />
                      Copy JS Script
                    </>
                  )}
                </Button>
              </div>

              <pre className="rounded-xl bg-slate-950 text-slate-100 p-4 text-[11px] font-mono overflow-x-auto max-h-72 leading-relaxed border border-slate-800">
                {appsScriptCode}
              </pre>
            </>
          );
        })()}
      </Card>
    </div>
  );
}

export default IntegrationSettingsTab;

