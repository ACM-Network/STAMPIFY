import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { AlertCircle, Camera, CameraOff, ImageUp, Loader2 } from 'lucide-react';
import { Button } from '../ui/Button';

interface MerchantQrScannerProps {
  onDecodedToken: (token: string) => void;
  disabled?: boolean;
}

/**
 * Real device camera QR scanner using `html5-qrcode`, with QR image upload fallback.
 */
export function MerchantQrScanner({ onDecodedToken, disabled = false }: MerchantQrScannerProps) {
  const readerId = `stampify-qr-${useId().replace(/:/g, '')}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  async function stopScanner() {
    const instance = scannerRef.current;
    if (!instance) {
      setScanning(false);
      return;
    }

    try {
      if (instance.isScanning) {
        await instance.stop();
      }
      instance.clear();
    } catch {
      // Ignore cleanup errors if stream already stopped
    } finally {
      scannerRef.current = null;
      setScanning(false);
    }
  }

  useEffect(() => {
    return () => {
      const instance = scannerRef.current;
      if (instance) {
        void (async () => {
          try {
            if (instance.isScanning) {
              await instance.stop();
            }
            instance.clear();
          } catch {
            // Ignore unmount cleanup errors
          }
        })();
      }
    };
  }, []);

  async function startCamera() {
    setCameraError(null);
    setStarting(true);

    try {
      await stopScanner();

      const instance = new Html5Qrcode(readerId);
      scannerRef.current = instance;

      const cameras = await Html5Qrcode.getCameras();
      if (!cameras || cameras.length === 0) {
        throw new Error('No camera detected on this device.');
      }

      const preferred =
        cameras.find((cam) => /back|rear|environment/i.test(cam.label)) ?? cameras[0];

      await instance.start(
        preferred.id,
        {
          fps: 10,
          qrbox: { width: 220, height: 220 },
        },
        (decodedText) => {
          void stopScanner();
          onDecodedToken(decodedText.trim());
        },
        () => {
          // Ignore per-frame decode misses while scanning
        },
      );

      setScanning(true);
    } catch (err) {
      await stopScanner();
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to access camera. Check browser camera permissions.';
      setCameraError(message);
    } finally {
      setStarting(false);
    }
  }

  async function handleFileScan(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setCameraError(null);
    try {
      await stopScanner();
      const instance = new Html5Qrcode(readerId);
      const decoded = await instance.scanFile(file, false);
      instance.clear();
      onDecodedToken(decoded.trim());
    } catch {
      setCameraError('Could not detect a valid QR code in the selected image.');
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {scanning ? (
          <Button variant="outline" size="sm" onClick={() => void stopScanner()}>
            <CameraOff className="h-3.5 w-3.5" />
            Stop Camera
          </Button>
        ) : (
          <Button
            variant="primary"
            size="sm"
            onClick={() => void startCamera()}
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
      </div>

      {cameraError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50/80 p-3 text-xs text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{cameraError}</span>
        </div>
      ) : null}

      <div
        id={readerId}
        className={`overflow-hidden rounded-xl border border-slate-200 bg-slate-950/95 ${
          scanning ? 'min-h-[260px]' : 'hidden'
        }`}
      />
    </div>
  );
}
