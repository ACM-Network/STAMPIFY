import { useCallback, useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Html5QrcodeShim } from 'html5-qrcode/esm/code-decoder';
import { BaseLoggger } from 'html5-qrcode/esm/core';
import { AlertCircle, Camera, CameraOff, ImageUp, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '../ui/Button';

interface MerchantQrScannerProps {
  onDecodedToken: (token: string) => void;
  disabled?: boolean;
}

interface CameraDeviceOption {
  deviceId: string;
  label: string;
}

const SCAN_INTERVAL_MS = 140;
const VIDEO_READY_TIMEOUT_MS = 6000;
const MAX_DECODE_DIMENSION = 960;

function stopMediaStream(stream: MediaStream | null) {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try {
      track.onended = null;
      track.stop();
    } catch {
      // Ignore track stop errors
    }
  }
}

function formatCameraError(err: unknown): string {
  const inIframe = typeof window !== 'undefined' && window.self !== window.top;

  if (err instanceof DOMException) {
    switch (err.name) {
      case 'NotAllowedError':
      case 'PermissionDeniedError':
        return inIframe
          ? 'Camera permission was blocked or denied inside the embedded preview. Allow camera access in your browser or open STAMPIFY directly in a standalone HTTPS tab.'
          : 'Camera permission was denied. Allow camera access in your browser site settings and try again.';
      case 'NotFoundError':
      case 'DevicesNotFoundError':
        return 'No camera was found on this device. Connect a camera or use "Scan QR Image".';
      case 'NotReadableError':
      case 'TrackStartError':
        return 'Camera could not be started because it is already in use by another app or tab. Close other camera apps and retry.';
      case 'OverconstrainedError':
      case 'ConstraintNotSatisfiedError':
        return 'The selected camera could not satisfy video constraints. Try selecting another camera or restarting.';
      case 'SecurityError':
        return 'Camera access is blocked by browser security policy. Open STAMPIFY over HTTPS (or localhost).';
      case 'AbortError':
        return 'Camera initialization was interrupted. Please try starting the scanner again.';
      default:
        return err.message || `Camera error (${err.name}).`;
    }
  }

  if (err instanceof Error) {
    return err.message;
  }

  if (typeof err === 'string' && err.trim().length > 0) {
    return err;
  }

  return 'Unable to access camera. Check browser camera permissions or use "Scan QR Image".';
}

function isConstraintError(err: unknown): boolean {
  return (
    err instanceof DOMException &&
    (err.name === 'OverconstrainedError' ||
      err.name === 'ConstraintNotSatisfiedError' ||
      err.name === 'NotFoundError')
  );
}

async function acquireCameraStream(preferredDeviceId?: string): Promise<MediaStream> {
  const mediaDevices = navigator.mediaDevices;

  const candidateConstraints: MediaStreamConstraints[] = preferredDeviceId
    ? [
        {
          audio: false,
          video: {
            deviceId: { exact: preferredDeviceId },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        },
        {
          audio: false,
          video: { deviceId: { exact: preferredDeviceId } },
        },
        { audio: false, video: true },
      ]
    : [
        {
          audio: false,
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        },
        {
          audio: false,
          video: { facingMode: 'environment' },
        },
        { audio: false, video: true },
      ];

  let lastError: unknown = null;
  for (let i = 0; i < candidateConstraints.length; i += 1) {
    try {
      return await mediaDevices.getUserMedia(candidateConstraints[i]);
    } catch (err) {
      lastError = err;
      const hasNext = i < candidateConstraints.length - 1;
      if (!hasNext || !isConstraintError(err)) {
        throw err;
      }
    }
  }

  throw lastError ?? new Error('Unable to open a camera stream.');
}

async function waitForVideoFrame(video: HTMLVideoElement): Promise<void> {
  const startedAt = Date.now();

  if (video.readyState < HTMLMediaElement.HAVE_METADATA) {
    await new Promise<void>((resolve, reject) => {
      const timeoutId = window.setTimeout(() => {
        cleanup();
        reject(new Error('Camera stream opened, but video metadata timed out.'));
      }, VIDEO_READY_TIMEOUT_MS);

      const onReady = () => {
        cleanup();
        resolve();
      };

      const onError = () => {
        cleanup();
        reject(new Error('Video element failed to load the camera stream.'));
      };

      const cleanup = () => {
        window.clearTimeout(timeoutId);
        video.removeEventListener('loadedmetadata', onReady);
        video.removeEventListener('canplay', onReady);
        video.removeEventListener('error', onError);
      };

      video.addEventListener('loadedmetadata', onReady);
      video.addEventListener('canplay', onReady);
      video.addEventListener('error', onError);
    });
  }

  await video.play();

  while (video.videoWidth === 0 || video.videoHeight === 0) {
    if (Date.now() - startedAt > VIDEO_READY_TIMEOUT_MS) {
      throw new Error(
        'Camera permission was granted, but no video frames arrived (0x0 stream). Check if another app is blocking the camera.',
      );
    }
    await new Promise<void>((resolve) => window.setTimeout(resolve, 60));
  }
}

/**
 * Reliable device camera QR scanner using `navigator.mediaDevices.getUserMedia`,
 * a directly bound `<video>` preview, `html5-qrcode` decoding, and QR image fallback.
 */
export function MerchantQrScanner({ onDecodedToken, disabled = false }: MerchantQrScannerProps) {
  const fileScanContainerId = `stampify-qr-file-${useId().replace(/:/g, '')}`;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const decoderRef = useRef<Html5QrcodeShim | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const attemptIdRef = useRef(0);
  const mountedRef = useRef(true);
  const scanningRef = useRef(false);
  const resumeOnVisibleRef = useRef(false);
  const selectedDeviceIdRef = useRef<string>('');
  const onDecodedTokenRef = useRef(onDecodedToken);
  onDecodedTokenRef.current = onDecodedToken;

  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameras, setCameras] = useState<CameraDeviceOption[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');

  const clearScanTimer = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
  }, []);

  const stopScanner = useCallback(() => {
    attemptIdRef.current += 1;
    clearScanTimer();
    scanningRef.current = false;
    resumeOnVisibleRef.current = false;

    const currentStream = streamRef.current;
    streamRef.current = null;
    stopMediaStream(currentStream);

    const video = videoRef.current;
    if (video) {
      try {
        video.pause();
      } catch {
        // Ignore pause error
      }
      video.srcObject = null;
    }

    if (mountedRef.current) {
      setScanning(false);
      setStarting(false);
    }
  }, [clearScanTimer]);

  const getDecoder = useCallback((): Html5QrcodeShim => {
    if (!decoderRef.current) {
      decoderRef.current = new Html5QrcodeShim(
        [Html5QrcodeSupportedFormats.QR_CODE],
        true,
        false,
        new BaseLoggger(false),
      );
    }
    return decoderRef.current;
  }, []);

  const scheduleNextFrameScan = useCallback(
    (attemptId: number) => {
      clearScanTimer();

      if (
        !mountedRef.current ||
        !scanningRef.current ||
        attemptId !== attemptIdRef.current ||
        document.visibilityState === 'hidden'
      ) {
        return;
      }

      scanTimerRef.current = window.setTimeout(() => {
        void (async () => {
          if (
            !mountedRef.current ||
            !scanningRef.current ||
            attemptId !== attemptIdRef.current ||
            document.visibilityState === 'hidden'
          ) {
            return;
          }

          const video = videoRef.current;
          if (
            !video ||
            video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
            video.videoWidth === 0 ||
            video.videoHeight === 0
          ) {
            scheduleNextFrameScan(attemptId);
            return;
          }

          try {
            if (!canvasRef.current) {
              canvasRef.current = document.createElement('canvas');
            }
            const canvas = canvasRef.current;
            const scale = Math.min(
              1,
              MAX_DECODE_DIMENSION / Math.max(video.videoWidth, video.videoHeight),
            );
            const targetWidth = Math.max(1, Math.round(video.videoWidth * scale));
            const targetHeight = Math.max(1, Math.round(video.videoHeight * scale));

            if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
              canvas.width = targetWidth;
              canvas.height = targetHeight;
            }

            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
              const result = await getDecoder().decodeRobustlyAsync(canvas);
              if (
                mountedRef.current &&
                attemptId === attemptIdRef.current &&
                result?.text?.trim()
              ) {
                stopScanner();
                onDecodedTokenRef.current(result.text.trim());
                return;
              }
            }
          } catch {
            // No QR code detected in this frame; continue scanning
          }

          scheduleNextFrameScan(attemptId);
        })();
      }, SCAN_INTERVAL_MS);
    },
    [clearScanTimer, getDecoder, stopScanner],
  );

  const refreshCameraList = useCallback(async (activeStream: MediaStream) => {
    if (!navigator.mediaDevices?.enumerateDevices) return;

    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices
        .filter((d) => d.kind === 'videoinput')
        .map((d, index) => ({
          deviceId: d.deviceId,
          label: d.label.trim() || `Camera ${index + 1}`,
        }))
        .filter((d) => d.deviceId.length > 0);

      if (!mountedRef.current) return;
      setCameras(videoInputs);

      const activeTrackDeviceId =
        activeStream.getVideoTracks()[0]?.getSettings().deviceId ?? '';
      if (activeTrackDeviceId) {
        selectedDeviceIdRef.current = activeTrackDeviceId;
        setSelectedDeviceId(activeTrackDeviceId);
      } else if (videoInputs.length > 0 && !selectedDeviceIdRef.current) {
        selectedDeviceIdRef.current = videoInputs[0].deviceId;
        setSelectedDeviceId(videoInputs[0].deviceId);
      }
    } catch {
      // Ignore device enumeration errors; active stream still works
    }
  }, []);

  const startCamera = useCallback(
    async (explicitDeviceId?: string) => {
      stopScanner();

      if (typeof window !== 'undefined' && !window.isSecureContext) {
        setCameraError(
          'Camera access requires HTTPS (or localhost). Open STAMPIFY over a secure HTTPS URL to scan QR codes.',
        );
        return;
      }

      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        const inIframe = typeof window !== 'undefined' && window.self !== window.top;
        setCameraError(
          inIframe
            ? 'Camera access is unavailable inside this embedded preview frame. Open STAMPIFY directly in a browser tab over HTTPS or use "Scan QR Image".'
            : 'Camera access is not supported in this browser. Use a modern browser or "Scan QR Image".',
        );
        return;
      }

      const attemptId = ++attemptIdRef.current;
      setCameraError(null);
      setStarting(true);

      let acquiredStream: MediaStream | null = null;
      try {
        const targetId = explicitDeviceId ?? (selectedDeviceIdRef.current || undefined);
        acquiredStream = await acquireCameraStream(targetId);

        if (!mountedRef.current || attemptId !== attemptIdRef.current) {
          stopMediaStream(acquiredStream);
          return;
        }

        // Wait one animation frame if videoRef is mounting because starting just became true
        if (!videoRef.current) {
          await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
        }

        const video = videoRef.current;
        if (!video || !mountedRef.current || attemptId !== attemptIdRef.current) {
          stopMediaStream(acquiredStream);
          return;
        }

        const videoTrack = acquiredStream.getVideoTracks()[0];
        if (!videoTrack) {
          stopMediaStream(acquiredStream);
          throw new Error('Camera stream started without an active video track.');
        }

        videoTrack.onended = () => {
          if (!mountedRef.current || attemptId !== attemptIdRef.current) return;
          if (document.visibilityState === 'hidden') {
            resumeOnVisibleRef.current = true;
            clearScanTimer();
            return;
          }
          stopScanner();
          setCameraError('Camera stream stopped unexpectedly. Tap "Start Camera Scanner" to retry.');
        };

        streamRef.current = acquiredStream;
        video.muted = true;
        video.playsInline = true;
        video.autoplay = true;
        video.srcObject = acquiredStream;

        await waitForVideoFrame(video);

        if (!mountedRef.current || attemptId !== attemptIdRef.current) {
          stopScanner();
          return;
        }

        scanningRef.current = true;
        setStarting(false);
        setScanning(true);

        void refreshCameraList(acquiredStream);
        scheduleNextFrameScan(attemptId);
      } catch (err) {
        stopMediaStream(acquiredStream);
        if (mountedRef.current && attemptId === attemptIdRef.current) {
          stopScanner();
          setCameraError(formatCameraError(err));
        }
      }
    },
    [clearScanTimer, refreshCameraList, scheduleNextFrameScan, stopScanner],
  );

  useEffect(() => {
    mountedRef.current = true;

    function handleVisibilityChange() {
      if (document.visibilityState === 'hidden') {
        clearScanTimer();
        return;
      }

      const activeStream = streamRef.current;
      const track = activeStream?.getVideoTracks()[0];
      const shouldResume =
        resumeOnVisibleRef.current ||
        (scanningRef.current && (!track || track.readyState !== 'live'));

      if (shouldResume) {
        resumeOnVisibleRef.current = false;
        void startCamera(selectedDeviceIdRef.current || undefined);
        return;
      }

      if (scanningRef.current && videoRef.current) {
        const video = videoRef.current;
        if (video.paused) {
          void video.play().catch(() => {
            void startCamera(selectedDeviceIdRef.current || undefined);
          });
        }
        scheduleNextFrameScan(attemptIdRef.current);
      }
    }

    function handlePageHide() {
      stopScanner();
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      mountedRef.current = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      stopScanner();
    };
  }, [clearScanTimer, scheduleNextFrameScan, startCamera, stopScanner]);

  async function handleCameraChange(event: ChangeEvent<HTMLSelectElement>) {
    const nextDeviceId = event.target.value;
    selectedDeviceIdRef.current = nextDeviceId;
    setSelectedDeviceId(nextDeviceId);
    if (scanning || starting) {
      await startCamera(nextDeviceId);
    }
  }

  async function handleFileScan(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setCameraError(null);
    stopScanner();
    try {
      const instance = new Html5Qrcode(fileScanContainerId);
      const decoded = await instance.scanFile(file, false);
      instance.clear();
      onDecodedToken(decoded.trim());
    } catch {
      setCameraError('Could not detect a valid QR code in the selected image.');
    }
  }

  const isPreviewVisible = starting || scanning;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {scanning ? (
          <Button type="button" variant="outline" size="sm" onClick={stopScanner}>
            <CameraOff className="h-3.5 w-3.5" />
            Stop Camera
          </Button>
        ) : (
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => void startCamera(selectedDeviceId || undefined)}
            disabled={starting || disabled}
          >
            {starting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Starting camera...
              </>
            ) : (
              <>
                <Camera className="h-3.5 w-3.5" />
                Start Camera Scanner
              </>
            )}
          </Button>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={(event) => void handleFileScan(event)}
          className="hidden"
          aria-label="Scan QR image file"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || starting}
          onClick={() => fileInputRef.current?.click()}
        >
          <ImageUp className="h-3.5 w-3.5" />
          Scan QR Image
        </Button>

        {cameras.length > 1 ? (
          <select
            aria-label="Select camera"
            value={selectedDeviceId}
            onChange={(event) => void handleCameraChange(event)}
            disabled={disabled || starting}
            className="max-w-[220px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          >
            {cameras.map((cam) => (
              <option key={cam.deviceId} value={cam.deviceId}>
                {cam.label}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      {cameraError ? (
        <div
          role="alert"
          className="flex items-start justify-between gap-2.5 rounded-xl border border-rose-200 bg-rose-50/80 p-3 text-xs text-rose-900"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{cameraError}</span>
          </div>
          {!starting ? (
            <button
              type="button"
              onClick={() => void startCamera(selectedDeviceId || undefined)}
              className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-100"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </button>
          ) : null}
        </div>
      ) : null}

      <div
        className={`relative overflow-hidden rounded-xl border border-slate-200 bg-slate-950 ${
          isPreviewVisible ? 'aspect-video min-h-[260px] w-full' : 'hidden'
        }`}
      >
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="h-full w-full object-cover"
        />

        {scanning ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <div className="h-48 w-48 rounded-2xl border-2 border-emerald-400/90 shadow-[0_0_0_9999px_rgba(15,23,42,0.35)]" />
          </div>
        ) : null}

        {starting ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/75 text-white">
            <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
            <p className="mt-2 text-xs font-medium text-slate-200">
              Connecting to camera...
            </p>
          </div>
        ) : null}
      </div>

      <div id={fileScanContainerId} className="hidden" aria-hidden="true" />
    </div>
  );
}
