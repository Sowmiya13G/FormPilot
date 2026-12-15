'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  QrCode,
  Camera,
  CameraOff,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Search,
  RefreshCw,
  Upload,
} from 'lucide-react';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import { IRegistration } from '@/types';
import { useToast } from '@/context/ToastContext';

interface ScanQrClientProps {
  initialCheckIns: IRegistration[];
}

interface ScanOutcome {
  type: 'success' | 'already' | 'error';
  message: string;
  registration?: IRegistration;
  sheetSynced?: boolean;
  sheetSyncMessage?: string;
}

export function ScanQrClient({ initialCheckIns }: ScanQrClientProps) {
  const { toast } = useToast();
  const [manualCode, setManualCode] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);
  const [checkIns, setCheckIns] = useState<IRegistration[]>(initialCheckIns);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const scannerRef = useRef<any>(null);
  const lastScannedRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshCheckIns = async () => {
    try {
      const res = await fetch('/api/registrations/scan');
      const data = await res.json();
      if (res.ok && Array.isArray(data.checkIns)) {
        setCheckIns(data.checkIns);
      }
    } catch {
      // Ignore refresh error
    }
  };

  const submitScanCode = async (rawCode: string, fromCamera = false) => {
    const trimmed = rawCode.trim();
    if (!trimmed) return;

    // Debounce identical consecutive camera reads within 3 seconds
    if (fromCamera) {
      const now = Date.now();
      if (lastScannedRef.current.code === trimmed && now - lastScannedRef.current.at < 3000) {
        return;
      }
      lastScannedRef.current = { code: trimmed, at: now };
    }

    setIsProcessing(true);
    try {
      const res = await fetch('/api/registrations/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: trimmed }),
      });
      const data = await res.json();

      if (!res.ok) {
        const msg = data.error || 'Invalid QR code';
        setOutcome({ type: 'error', message: msg });
        toast.error(msg);
        return;
      }

      if (data.alreadyCheckedIn) {
        setOutcome({
          type: 'already',
          message: 'Attendee already checked in.',
          registration: data.registration,
        });
        toast.error('Already checked in');
      } else {
        setOutcome({
          type: 'success',
          message: data.message || 'Attendance marked successfully.',
          registration: data.registration,
          sheetSynced: data.sheetSynced,
          sheetSyncMessage: data.sheetSyncMessage,
        });
        toast.success('Attendance marked!');
        setManualCode('');
        await refreshCheckIns();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Scan failed';
      setOutcome({ type: 'error', message: msg });
      toast.error(msg);
    } finally {
      setIsProcessing(false);
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        await scannerRef.current.clear();
      } catch {
        // Ignore stop errors
      }
      scannerRef.current = null;
    }
    setIsCameraActive(false);
  };

  const startCamera = async () => {
    setOutcome(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      const msg =
        'Camera access is unavailable in this browser context. Please open the site over HTTPS or use Upload & Scan.';
      setOutcome({ type: 'error', message: msg });
      toast.error(msg);
      return;
    }

    try {
      // Trigger the browser camera permission prompt immediately inside the user tap gesture
      const probeStream = await navigator.mediaDevices
        .getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
        .catch(() => navigator.mediaDevices.getUserMedia({ video: true, audio: false }));
      probeStream.getTracks().forEach((t) => t.stop());

      setIsCameraActive(true);
      const { Html5Qrcode } = await import('html5-qrcode');
      const scanner = new Html5Qrcode('qr-reader-container');
      scannerRef.current = scanner;

      let cameraConfig: string | MediaTrackConstraints = { facingMode: 'environment' };
      try {
        const cameras = await Html5Qrcode.getCameras();
        if (Array.isArray(cameras) && cameras.length > 0) {
          const backCam = cameras.find((c) =>
            /back|rear|environment/i.test(c.label || '')
          );
          cameraConfig = (backCam || cameras[0]).id;
        }
      } catch {
        // Fall back to facingMode constraint
      }

      try {
        await scanner.start(
          cameraConfig,
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText: string) => {
            void submitScanCode(decodedText, true);
          },
          () => {
            // Ignore per-frame decode misses
          }
        );
      } catch {
        await scanner.start(
          { facingMode: 'user' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText: string) => {
            void submitScanCode(decodedText, true);
          },
          () => {}
        );
      }
    } catch (err) {
      setIsCameraActive(false);
      const msg =
        err instanceof Error
          ? err.message
          : 'Camera permission denied or unavailable. Please allow camera access in browser settings or use Upload & Scan.';
      setOutcome({ type: 'error', message: msg });
      toast.error(msg);
    }
  };

  const decodeQrFromImageFile = async (file: File): Promise<string | null> => {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Failed to load image'));
        el.src = objectUrl;
      });

      // 1. Try native browser BarcodeDetector if available (Chrome/Edge)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const BD = (window as any).BarcodeDetector;
      if (BD) {
        try {
          const detector = new BD({ formats: ['qr_code'] });
          const results = await detector.detect(img);
          if (Array.isArray(results) && results[0]?.rawValue) {
            return String(results[0].rawValue);
          }
        } catch {
          // Fall through to jsQR canvas decoder
        }
      }

      // 2. Decode via offscreen canvas + jsQR across multiple scales with white quiet-zone padding
      const jsQR = (await import('jsqr')).default;
      const natW = img.naturalWidth || img.width || 1;
      const natH = img.naturalHeight || img.height || 1;
      const maxNat = Math.max(natW, natH);
      const targetDims = Array.from(
        new Set([maxNat, 800, 500].map((d) => Math.min(d, maxNat > 500 ? d : maxNat)))
      );
      const pad = 24;

      for (const targetMax of targetDims) {
        const scale = targetMax / maxNat;
        const drawW = Math.max(1, Math.round(natW * scale));
        const drawH = Math.max(1, Math.round(natH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = drawW + pad * 2;
        canvas.height = drawH + pad * 2;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, pad, pad, drawW, drawH);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });

        if (decoded?.data) {
          return decoded.data;
        }
      }

      // 3. Fallback to Html5Qrcode.scanFile on an off-screen (non-hidden) container
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        const fileScanner = new Html5Qrcode('qr-file-reader-container');
        try {
          const decodedText = await fileScanner.scanFile(file, false);
          if (decodedText) return decodedText;
        } finally {
          try {
            fileScanner.clear();
          } catch {
            // Ignore cleanup errors
          }
        }
      } catch {
        // Ignore fallback failure
      }

      return null;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setOutcome(null);
    setIsProcessing(true);
    try {
      const decodedText = await decodeQrFromImageFile(file);
      if (!decodedText) {
        const msg = 'No valid QR code found in the uploaded image.';
        setOutcome({ type: 'error', message: msg });
        toast.error(msg);
        setIsProcessing(false);
        return;
      }
      await submitScanCode(decodedText);
    } catch {
      const msg = 'No valid QR code found in the uploaded image.';
      setOutcome({ type: 'error', message: msg });
      toast.error(msg);
      setIsProcessing(false);
    }
  };

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        void scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  const getAttendeeName = (reg?: IRegistration) => {
    if (!reg?.data) return 'Attendee';
    return String(
      reg.data.name || reg.data.employeeName || reg.data.email || reg.registrationId
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <QrCode className="w-6 h-6 text-blue-600" />
            Venue QR Check-In
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Scan attendee QR passes using your camera or USB scanner to mark attendance in MongoDB and Google Sheets.
          </p>
        </div>

        <Button
          variant={isCameraActive ? 'danger' : 'primary'}
          onClick={() => (isCameraActive ? void stopCamera() : void startCamera())}
        >
          {isCameraActive ? (
            <>
              <CameraOff className="w-4 h-4 mr-1.5" />
              Stop Camera
            </>
          ) : (
            <>
              <Camera className="w-4 h-4 mr-1.5" />
              Start Camera Scanner
            </>
          )}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Scanner & Manual Input */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="p-5 space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Scanner Input
            </h2>

            <div
              id="qr-reader-container"
              className={
                isCameraActive
                  ? 'w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-black min-h-[260px]'
                  : 'h-0 overflow-hidden'
              }
            />
            <div
              id="qr-file-reader-container"
              style={{ position: 'fixed', left: '-9999px', top: 0, width: '320px', height: '320px' }}
              aria-hidden="true"
            />

            {/* Upload QR Image from Gallery */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3">
              <div className="text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                  Upload QR from Gallery
                </span>
                <span className="text-[11px] text-slate-400">
                  Select a saved QR pass image (PNG / JPG) to scan &amp; check in.
                </span>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleFileUpload(e)}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={isProcessing}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="w-3.5 h-3.5 mr-1.5" />
                Upload &amp; Scan
              </Button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submitScanCode(manualCode);
              }}
              className="space-y-3"
            >
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                Manual / USB Barcode Scanner Input
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    placeholder="Scan or paste QR code / Registration ID..."
                    className="w-full pl-9 pr-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <Button type="submit" variant="primary" isLoading={isProcessing}>
                  Check In
                </Button>
              </div>
            </form>
          </Card>

          {/* Outcome Banner */}
          {outcome && (
            <Card
              className={`p-5 border-2 ${
                outcome.type === 'success'
                  ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                  : outcome.type === 'already'
                    ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/30'
                    : 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/30'
              }`}
            >
              <div className="flex items-start gap-3">
                {outcome.type === 'success' && (
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                )}
                {outcome.type === 'already' && (
                  <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
                )}
                {outcome.type === 'error' && (
                  <XCircle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1.5 text-xs flex-1">
                  <p className="font-bold text-sm text-slate-900 dark:text-white">
                    {outcome.message}
                  </p>
                  {outcome.registration && (
                    <div className="space-y-1 text-slate-700 dark:text-slate-300">
                      <p>
                        <span className="font-semibold">Attendee:</span>{' '}
                        {getAttendeeName(outcome.registration)}
                      </p>
                      <p>
                        <span className="font-semibold">Event:</span>{' '}
                        {outcome.registration.eventName}
                      </p>
                      <p className="font-mono">
                        <span className="font-sans font-semibold">Reg ID:</span>{' '}
                        {outcome.registration.registrationId}
                      </p>
                      <p>
                        <span className="font-semibold">Total Tickets:</span>{' '}
                        {outcome.registration.ticketSummary?.totalTickets ?? 1}
                      </p>
                      {outcome.registration.checkedInAt && (
                        <p>
                          <span className="font-semibold">Checked In At:</span>{' '}
                          {new Date(outcome.registration.checkedInAt).toLocaleString('en-IN')}
                        </p>
                      )}
                      {outcome.type === 'success' && (
                        <p className="pt-1">
                          <Badge variant={outcome.sheetSynced ? 'success' : 'warning'}>
                            {outcome.sheetSynced
                              ? 'Google Sheet Updated'
                              : outcome.sheetSyncMessage || 'DB Marked (Sheet not synced)'}
                          </Badge>
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </Card>
          )}
        </div>

        {/* Recent Check-Ins Feed */}
        <div className="lg:col-span-7">
          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Recent Venue Check-Ins ({checkIns.length})
              </h2>
              <Button variant="outline" size="sm" onClick={() => void refreshCheckIns()}>
                <RefreshCw className="w-3.5 h-3.5 mr-1" />
                Refresh
              </Button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                <thead className="bg-slate-50 dark:bg-slate-800/60 uppercase tracking-wider text-slate-400 font-semibold border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="px-3 py-2.5">Attendee</th>
                    <th className="px-3 py-2.5">Event</th>
                    <th className="px-3 py-2.5">Tickets</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Checked In</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {checkIns.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-8 text-center text-slate-400">
                        No attendees checked in yet.
                      </td>
                    </tr>
                  ) : (
                    checkIns.map((reg) => (
                      <tr key={reg._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                        <td className="px-3 py-3">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {getAttendeeName(reg)}
                          </div>
                          <div className="font-mono text-[10px] text-slate-400">
                            {reg.qrCode || reg.registrationId}
                          </div>
                        </td>
                        <td className="px-3 py-3">{reg.eventName}</td>
                        <td className="px-3 py-3 font-mono">
                          {reg.ticketSummary?.totalTickets ?? 1}
                        </td>
                        <td className="px-3 py-3">
                          <Badge variant="success">CHECKED_IN</Badge>
                        </td>
                        <td className="px-3 py-3 text-right text-slate-400">
                          {reg.checkedInAt
                            ? new Date(reg.checkedInAt).toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default ScanQrClient;
