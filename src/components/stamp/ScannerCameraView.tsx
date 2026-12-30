import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, Flashlight, FlashlightOff, RefreshCw, AlertCircle } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';

interface ScannerCameraViewProps {
  disabled?: boolean;
  onDecoded: (decodedText: string) => void;
}

interface CameraDeviceOption {
  id: string;
  label: string;
}

type TorchTrackCapabilities = {
  torchFeature?: () => {
    isSupported: () => boolean;
    apply: (enabled: boolean) => Promise<void>;
  };
  applyVideoConstraints?: (constraints: MediaTrackConstraints) => Promise<void>;
};

const READER_ELEMENT_ID = 'sulitngani-qr-reader-region';

/**
 * User-triggered mobile & desktop QR camera scanner.
 * - Never auto-starts the camera on mount.
 * - Prefers rear camera on mobile devices.
 * - Pauses/stops immediately on decode and prevents duplicate submissions.
 * - Cleans up active camera tracks cleanly on unmount or navigation.
 */
export function ScannerCameraView({ disabled = false, onDecoded }: ScannerCameraViewProps) {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const decodeLockedRef = useRef(false);
  const isMountedRef = useRef(true);

  const [isScanning, setIsScanning] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [cameras, setCameras] = useState<CameraDeviceOption[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchEnabled, setTorchEnabled] = useState(false);

  const stopScanner = useCallback(async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
      } catch {
        // Ignore stop race conditions during rapid navigation
      }
      try {
        instance.clear();
      } catch {
        // Ignore clear errors if DOM already unmounted
      }
    }
    if (isMountedRef.current) {
      setIsScanning(false);
      setIsStarting(false);
      setTorchEnabled(false);
      setTorchSupported(false);
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      void stopScanner();
    };
  }, [stopScanner]);

  useEffect(() => {
    if (disabled && isScanning) {
      void stopScanner();
    }
  }, [disabled, isScanning, stopScanner]);

  const startScanner = useCallback(
    async (explicitCameraId?: string) => {
      if (disabled || isStarting) return;
      setCameraError(null);
      setPermissionDenied(false);
      setIsStarting(true);
      decodeLockedRef.current = false;

      try {
        await stopScanner();

        const available = await Html5Qrcode.getCameras();
        if (!isMountedRef.current) return;

        if (!available || available.length === 0) {
          setCameraError(
            'No camera was detected on this device. You can still validate a customer using the manual code option below.'
          );
          setIsStarting(false);
          return;
        }

        setCameras(available);
        const preferred =
          explicitCameraId ||
          selectedCameraId ||
          available.find((c) => /back|rear|environment/i.test(c.label))?.id ||
          available[0].id;
        setSelectedCameraId(preferred);

        const qr = new Html5Qrcode(READER_ELEMENT_ID, { verbose: false });
        scannerRef.current = qr;

        const cameraConfig = explicitCameraId || selectedCameraId
          ? { deviceId: { exact: preferred } }
          : { facingMode: 'environment' as const };

        await qr.start(
          cameraConfig,
          {
            fps: 10,
            qrbox: { width: 240, height: 240 },
            aspectRatio: 1.0,
          },
          (decodedText) => {
            if (decodeLockedRef.current) return;
            const trimmed = decodedText.trim();
            if (!trimmed) return;
            decodeLockedRef.current = true;
            void stopScanner().finally(() => {
              if (isMountedRef.current) {
                onDecoded(trimmed);
              }
            });
          },
          () => {
            // Frame-level decode misses are expected while aiming the camera
          }
        );

        if (!isMountedRef.current) {
          await stopScanner();
          return;
        }

        setIsScanning(true);
        setIsStarting(false);

        // Probe torch capability safely (supported mainly on mobile Chrome rear cameras)
        try {
          const caps = qr.getRunningTrackCameraCapabilities() as unknown as TorchTrackCapabilities;
          if (caps?.torchFeature && caps.torchFeature().isSupported()) {
            setTorchSupported(true);
          } else {
            setTorchSupported(false);
          }
        } catch {
          setTorchSupported(false);
        }
      } catch (err) {
        await stopScanner();
        if (!isMountedRef.current) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (/permission|notallowed|denied/i.test(msg)) {
          setPermissionDenied(true);
          setCameraError(
            'Camera access was denied. Enable camera permissions in your browser settings, or enter the customer code manually below.'
          );
        } else if (/notfound|device|no camera/i.test(msg)) {
          setCameraError(
            'Camera is unavailable on this device. Use the manual code entry below instead.'
          );
        } else {
          setCameraError(
            `Unable to start camera scanner (${msg}). You can retry or enter the customer code manually.`
          );
        }
      }
    },
    [disabled, isStarting, onDecoded, selectedCameraId, stopScanner]
  );

  const handleToggleTorch = async () => {
    const instance = scannerRef.current;
    if (!instance || !torchSupported) return;
    const next = !torchEnabled;
    try {
      const caps = instance.getRunningTrackCameraCapabilities() as unknown as TorchTrackCapabilities;
      if (caps?.torchFeature && caps.torchFeature().isSupported()) {
        await caps.torchFeature().apply(next);
        setTorchEnabled(next);
      } else if (instance.applyVideoConstraints) {
        await instance.applyVideoConstraints({
          advanced: [{ torch: next } as unknown as MediaTrackConstraintSet],
        });
        setTorchEnabled(next);
      }
    } catch {
      setTorchSupported(false);
      setTorchEnabled(false);
    }
  };

  const handleSwitchCamera = async (nextId: string) => {
    setSelectedCameraId(nextId);
    if (isScanning) {
      await startScanner(nextId);
    }
  };

  return (
    <div className="rounded-[24px] border border-[#E5EAE6] dark:border-[#1E332B] bg-white dark:bg-[#111E19] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[#0F1F1A] dark:text-[#F1F6F3]">
            Camera QR Scanner
          </h2>
          <p className="text-xs text-[#5B6B64] dark:text-[#98ABA3]">
            Tap Start Scanning to activate your camera. Scanning pauses automatically once a card is detected.
          </p>
        </div>

        {isScanning && torchSupported && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleToggleTorch()}
            className="min-h-[44px]"
          >
            {torchEnabled ? (
              <>
                <FlashlightOff className="w-4 h-4" aria-hidden="true" />
                Torch Off
              </>
            ) : (
              <>
                <Flashlight className="w-4 h-4" aria-hidden="true" />
                Torch On
              </>
            )}
          </Button>
        )}
      </div>

      {/* Camera Viewport */}
      <div className="relative overflow-hidden rounded-[20px] border border-[#D4DDD6] dark:border-[#244035] bg-[#0B1512] min-h-[280px] flex items-center justify-center">
        <div
          id={READER_ELEMENT_ID}
          className={`w-full max-w-[420px] mx-auto ${isScanning ? 'block' : 'hidden'}`}
        />

        {!isScanning && (
          <div className="px-6 py-10 text-center space-y-3 max-w-sm">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-[#087F5B]/20 text-[#34D399] flex items-center justify-center">
              {cameraError ? (
                <CameraOff className="w-7 h-7" aria-hidden="true" />
              ) : (
                <Camera className="w-7 h-7" aria-hidden="true" />
              )}
            </div>
            <p className="text-sm font-semibold text-[#F1F6F3]">
              {disabled
                ? 'Select an active branch above to unlock the scanner'
                : isStarting
                  ? 'Opening camera...'
                  : 'Camera is paused'}
            </p>
            <p className="text-xs text-[#98ABA3]">
              {disabled
                ? 'Every stamp is tied to a specific branch for accurate audit logs.'
                : 'Position the customer’s SulitNgani QR code inside the scan frame.'}
            </p>
          </div>
        )}
      </div>

      {cameraError && (
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] dark:border-[#7F1D1D] dark:bg-[#2A1414] p-3.5 text-xs text-[#991B1B] dark:text-[#FECACA] space-y-1.5"
        >
          <div className="flex items-start gap-2 font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{cameraError}</span>
          </div>
          {permissionDenied && (
            <p className="pl-6 text-[11px] opacity-90">
              Tip: On mobile Safari or Chrome, tap the lock or site settings icon in the address bar and set Camera to Allow, then tap Start Scanning again.
            </p>
          )}
        </div>
      )}

      {/* Camera switcher when multiple cameras exist */}
      {cameras.length > 1 && (
        <div className="space-y-1.5">
          <label
            htmlFor="camera-device-select"
            className="text-xs font-semibold text-[#5B6B64] dark:text-[#98ABA3]"
          >
            Camera Device
          </label>
          <select
            id="camera-device-select"
            value={selectedCameraId}
            onChange={(e) => void handleSwitchCamera(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] px-3 text-sm text-[#0F1F1A] dark:text-[#F1F6F3] focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
          >
            {cameras.map((cam, idx) => (
              <option key={cam.id} value={cam.id}>
                {cam.label || `Camera ${idx + 1}`}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Explicit user action controls */}
      <div className="flex flex-wrap items-center gap-3">
        {!isScanning ? (
          <Button
            type="button"
            variant="primary"
            disabled={disabled || isStarting}
            onClick={() => void startScanner()}
            className="flex-1 min-h-[48px]"
          >
            <Camera className="w-4 h-4" aria-hidden="true" />
            {isStarting ? 'Starting Camera...' : 'Start Scanning'}
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={() => void stopScanner()}
            className="flex-1 min-h-[48px]"
          >
            <CameraOff className="w-4 h-4" aria-hidden="true" />
            Stop Camera
          </Button>
        )}

        {cameraError && !disabled && (
          <Button
            type="button"
            variant="outline"
            onClick={() => void startScanner()}
            className="min-h-[48px]"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Retry
          </Button>
        )}
      </div>
    </div>
  );
}
