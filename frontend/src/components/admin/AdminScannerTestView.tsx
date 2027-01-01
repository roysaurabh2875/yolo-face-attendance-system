import React, { useState, useRef, useEffect, useCallback } from 'react';
import { api } from '../../services/api';
import {
  Camera,
  Laptop,
  ScanFace,
  AlertTriangle,
  CheckCircle2,
  UserX,
  Trash2,
  StopCircle,
  Play,
} from 'lucide-react';

interface TestDetection {
  id: string;
  student_id?: string;
  name?: string;
  roll_number?: string;
  department?: string;
  photo_url?: string;
  label: string;
  confidence: string;
  confidence_score: number;
  x: number;
  y: number;
  w: number;
  h: number;
  status: 'recognized' | 'unrecognized';
}

interface TestLogEntry {
  id: string;
  timestamp: string;
  name: string;
  rollNumber: string;
  confidence: string;
  status: 'recognized' | 'unrecognized';
  inferenceMs: number;
}

const isPhoneOrVirtualLabel = (rawLabel: string) => {
  const lower = (rawLabel || '').toLowerCase();
  return (
    lower.includes('phone') ||
    lower.includes('mobile') ||
    lower.includes('android') ||
    lower.includes('iphone') ||
    lower.includes('windows virtual') ||
    lower.includes('droidcam') ||
    lower.includes('iriun') ||
    lower.includes('camo') ||
    lower.includes('virtual') ||
    lower.includes('continuity') ||
    lower.includes('link to windows') ||
    lower.includes('epoccam') ||
    lower.includes('obs')
  );
};

export const AdminScannerTestView: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const autoSwitchedRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [videoDevices, setVideoDevices] = useState<
    Array<{ deviceId: string; label: string; isLaptop: boolean }>
  >([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [threshold, setThreshold] = useState<number>(0.5);

  const [activeDetection, setActiveDetection] = useState<TestDetection | null>(null);
  const [inferenceMs, setInferenceMs] = useState<number | null>(null);
  const [testLogs, setTestLogs] = useState<TestLogEntry[]>([]);

  const enumerateCameras = useCallback(async (autoSelect = true) => {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');
      const classified = videoInputs.map((d, index) => {
        const rawLabel = d.label || `Camera ${index + 1}`;
        const lower = rawLabel.toLowerCase();
        const isPhone = isPhoneOrVirtualLabel(rawLabel);
        const isLaptop =
          !isPhone &&
          (lower.includes('integrated') ||
            lower.includes('internal') ||
            lower.includes('laptop') ||
            lower.includes('builtin') ||
            lower.includes('built-in') ||
            lower.includes('front') ||
            lower.includes('hd webcam') ||
            lower.includes('webcam') ||
            lower.includes('usb') ||
            Boolean(d.label));
        return {
          deviceId: d.deviceId,
          label: isLaptop ? `💻 ${rawLabel}` : isPhone ? `📱 ${rawLabel}` : `📷 ${rawLabel}`,
          isLaptop,
        };
      });

      classified.sort((a, b) => (b.isLaptop ? 1 : 0) - (a.isLaptop ? 1 : 0));
      setVideoDevices(classified);

      const withIds = classified.filter((c) => Boolean(c.deviceId));
      if (autoSelect && withIds.length > 0) {
        const best = withIds.find((c) => c.isLaptop) || withIds[0];
        setSelectedDeviceId((curr) =>
          curr && withIds.some((c) => c.deviceId === curr) ? curr : best.deviceId
        );
      }
      return classified;
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    enumerateCameras(true);
    api.warmupScanner().catch(() => {});
  }, [enumerateCameras]);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;

    const attachAndVerify = async (s: MediaStream) => {
      if (cancelled) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      const activeTrack = s.getVideoTracks()[0];
      const activeLabel = activeTrack?.label || '';
      const activeDevId = activeTrack?.getSettings?.().deviceId || '';
      const devices = await enumerateCameras(false);
      if (cancelled) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }

      if (!autoSwitchedRef.current && isPhoneOrVirtualLabel(activeLabel)) {
        const laptopCam = devices.find((d) => d.isLaptop && d.deviceId && d.deviceId !== activeDevId);
        if (laptopCam) {
          autoSwitchedRef.current = true;
          s.getTracks().forEach((t) => t.stop());
          setSelectedDeviceId(laptopCam.deviceId);
          return;
        }
      }

      stream = s;
      if (videoRef.current) {
        videoRef.current.srcObject = s;
        videoRef.current.play().catch(() => {});
      }
      if (activeDevId && !selectedDeviceId) {
        setSelectedDeviceId(activeDevId);
      }
      setCameraError(null);
    };

    if (cameraActive) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          window.isSecureContext
            ? 'Camera API is not supported in this browser.'
            : 'Camera access requires https:// on network URLs.'
        );
        setCameraActive(false);
        return;
      }

      const constraints: MediaStreamConstraints = {
        video: selectedDeviceId
          ? { deviceId: { exact: selectedDeviceId }, width: { ideal: 640 }, height: { ideal: 480 } }
          : { width: { ideal: 640 }, height: { ideal: 480 } },
      };

      navigator.mediaDevices
        .getUserMedia(constraints)
        .then(attachAndVerify)
        .catch(() => {
          if (cancelled) return;
          navigator.mediaDevices
            .getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 } } })
            .then(attachAndVerify)
            .catch((err: any) => {
              if (cancelled) return;
              const name = err?.name || '';
              setCameraError(
                name === 'NotAllowedError'
                  ? 'Camera permission denied. Allow camera access in browser settings.'
                  : name === 'NotFoundError'
                  ? 'No camera device found.'
                  : name === 'NotReadableError'
                  ? 'Camera is already in use by another app.'
                  : 'Unable to start camera.'
              );
              setCameraActive(false);
            });
        });
    } else {
      autoSwitchedRef.current = false;
      setActiveDetection(null);
    }

    return () => {
      cancelled = true;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [cameraActive, selectedDeviceId, enumerateCameras]);

  // Read-only face recognition test loop (NO attendance session or DB writes)
  useEffect(() => {
    if (!cameraActive) return;

    let isScanning = false;
    const interval = setInterval(async () => {
      if (isScanning || !videoRef.current || videoRef.current.readyState < 2) return;
      isScanning = true;
      try {
        const video = videoRef.current;
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.65);

        const result = await api.testScannerFrame(dataUrl, threshold);
        setInferenceMs(result.inference_ms);

        if (result.detections && result.detections.length > 0) {
          const det = result.detections[0];
          setActiveDetection(det);
          const now = new Date().toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          });
          setTestLogs((prev) => [
            {
              id: det.id,
              timestamp: now,
              name: det.name || 'Unrecognized Face',
              rollNumber: det.roll_number || '—',
              confidence: det.confidence,
              status: det.status,
              inferenceMs: result.inference_ms,
            },
            ...prev.slice(0, 14),
          ]);
        } else {
          setActiveDetection(null);
        }
      } catch {
        // Ignore transient frame errors
      } finally {
        isScanning = false;
      }
    }, 900);

    return () => clearInterval(interval);
  }, [cameraActive, threshold]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Live Camera Preview (2 cols) */}
      <div className="lg:col-span-2 bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden shadow-lg flex flex-col">
        {/* Toolbar */}
        <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <span
              className={`w-2 h-2 rounded-full ${
                cameraActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'
              }`}
            />
            <span className="font-mono font-bold text-slate-200 uppercase">
              {cameraActive ? 'Scanner Test Live' : 'Scanner Idle'}
            </span>
            {inferenceMs != null && cameraActive && (
              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                {inferenceMs} ms
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {videoDevices.length > 0 && (
              <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-xs">
                <Laptop className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <select
                  value={selectedDeviceId}
                  onChange={(e) => {
                    autoSwitchedRef.current = true;
                    setSelectedDeviceId(e.target.value);
                  }}
                  className="bg-transparent text-slate-200 text-xs focus:outline-hidden cursor-pointer max-w-[190px] truncate"
                >
                  {videoDevices.map((dev) => (
                    <option key={dev.deviceId} value={dev.deviceId} className="bg-slate-900 text-white">
                      {dev.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={() => setCameraActive((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                cameraActive
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-amber-600 hover:bg-amber-500 text-white'
              }`}
            >
              {cameraActive ? (
                <>
                  <StopCircle className="w-3.5 h-3.5" />
                  <span>Stop Camera</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Start Test Camera</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Camera Error Banner */}
        {cameraError && (
          <div className="px-4 py-2.5 bg-rose-950/90 border-b border-rose-500/40 flex items-center gap-2 text-xs text-rose-100">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{cameraError}</span>
          </div>
        )}

        {/* Video Frame */}
        <div className="relative aspect-video w-full bg-slate-950 flex items-center justify-center overflow-hidden">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
          />

          {!cameraActive && (
            <div className="flex flex-col items-center justify-center text-center p-6 gap-3">
              <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center">
                <ScanFace className="w-7 h-7 text-amber-400" />
              </div>
              <p className="text-sm font-bold text-white">Scanner Test Mode</p>
              <button
                type="button"
                onClick={() => setCameraActive(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>Start Test Camera</span>
              </button>
            </div>
          )}

          {/* Single Face Bounding Box */}
          {cameraActive && activeDetection && (
            <div
              className={`absolute border-2 rounded-sm pointer-events-none transition-all duration-150 ${
                activeDetection.status === 'recognized'
                  ? 'border-emerald-400 bg-emerald-500/10'
                  : 'border-rose-400 bg-rose-500/10'
              }`}
              style={{
                left: `${activeDetection.x}%`,
                top: `${activeDetection.y}%`,
                width: `${activeDetection.w}%`,
                height: `${activeDetection.h}%`,
              }}
            >
              <div
                className={`absolute -top-7 left-0 px-2 py-0.5 rounded text-[11px] font-mono font-bold text-white whitespace-nowrap shadow ${
                  activeDetection.status === 'recognized' ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
              >
                {activeDetection.status === 'recognized'
                  ? `${activeDetection.name} (${activeDetection.confidence})`
                  : `Unrecognized (${activeDetection.confidence})`}
              </div>
            </div>
          )}
        </div>

        {/* Threshold Control Footer */}
        <div className="px-4 py-3 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3 flex-1 min-w-[220px]">
            <span className="text-slate-400 font-semibold whitespace-nowrap">
              Match Threshold:
            </span>
            <input
              type="range"
              min={0.35}
              max={0.9}
              step={0.01}
              value={threshold}
              onChange={(e) => setThreshold(parseFloat(e.target.value))}
              className="flex-1 accent-amber-500 cursor-pointer"
            />
            <span className="font-mono font-bold text-amber-300 w-12 text-right">
              {(threshold * 100).toFixed(0)}%
            </span>
          </div>
          <span className="text-[11px] font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-2.5 py-1 rounded-lg">
            Read-Only · No DB Writes
          </span>
        </div>
      </div>

      {/* Right Column: Match Result & Detection History */}
      <div className="space-y-4">
        {/* Latest Match Card */}
        <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-5">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
            Live Match Result
          </h3>
          {activeDetection && activeDetection.status === 'recognized' ? (
            <div className="flex items-center gap-3.5">
              <img
                src={activeDetection.photo_url || `/api/students/${activeDetection.student_id}/photo`}
                alt={activeDetection.name}
                className="w-14 h-14 rounded-full object-cover ring-2 ring-emerald-500/60 shrink-0 bg-slate-700"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-emerald-400 text-[11px] font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> MATCHED
                </div>
                <p className="text-sm font-bold text-white truncate">{activeDetection.name}</p>
                <p className="text-xs font-mono text-amber-300">{activeDetection.roll_number}</p>
                <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-300 font-mono">
                  <span>{activeDetection.confidence}</span>
                  {activeDetection.department && (
                    <>
                      <span>·</span>
                      <span>{activeDetection.department}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : activeDetection ? (
            <div className="flex items-center gap-3 text-rose-300">
              <div className="w-11 h-11 rounded-full bg-rose-950/60 border border-rose-500/40 flex items-center justify-center shrink-0">
                <UserX className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold">Unrecognized</p>
                <p className="text-xs font-mono text-slate-400">
                  Best score: {activeDetection.confidence} (below {(threshold * 100).toFixed(0)}%)
                </p>
              </div>
            </div>
          ) : (
            <div className="py-5 text-center text-xs text-slate-500">
              {cameraActive ? 'Waiting for a face in frame...' : 'Start camera to test recognition'}
            </div>
          )}
        </div>

        {/* Recent Test Detections */}
        <div className="bg-slate-800/90 border border-slate-700 rounded-2xl overflow-hidden flex flex-col max-h-[380px]">
          <div className="px-4 py-3 border-b border-slate-700 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              Test Log ({testLogs.length})
            </h3>
            {testLogs.length > 0 && (
              <button
                type="button"
                onClick={() => setTestLogs([])}
                className="text-[11px] text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" /> Clear
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-700/70 overflow-y-auto flex-1">
            {testLogs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">No test detections yet.</div>
            ) : (
              testLogs.map((log) => (
                <div key={log.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p
                      className={`font-semibold truncate ${
                        log.status === 'recognized' ? 'text-white' : 'text-rose-300'
                      }`}
                    >
                      {log.name}
                    </p>
                    <p className="font-mono text-[10px] text-slate-400">
                      {log.rollNumber} · {log.timestamp} · {log.inferenceMs}ms
                    </p>
                  </div>
                  <span
                    className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded shrink-0 ${
                      log.status === 'recognized'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {log.confidence}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
