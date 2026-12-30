import React, { useEffect, useState } from 'react';
import { Download, WifiOff, Share } from 'lucide-react';
import { Button } from './Button';
import { Modal } from './Modal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handlePrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

export function PWAInstallButton({
  className,
  variant = 'outline',
  size = 'sm',
}: {
  className?: string;
  variant?: 'outline' | 'secondary' | 'ghost' | 'primary';
  size?: 'sm' | 'md';
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <Button
        variant={variant}
        size={size}
        onClick={() => void install()}
        leftIcon={<Download className="w-4 h-4" />}
        className={className}
      >
        Install App
      </Button>
    );
  }

  if (isIOS) {
    return (
      <>
        <Button
          variant={variant}
          size={size}
          onClick={() => setShowIOSGuide(true)}
          leftIcon={<Share className="w-4 h-4" />}
          className={className}
        >
          Install App
        </Button>
        <Modal
          open={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          title="Add SulitNgani to Home Screen"
          description="Install SulitNgani on your iPhone or iPad for quick browser access."
          maxWidth="sm"
        >
          <ol className="space-y-2.5 text-sm text-[#14251F] dark:text-[#E2ECE7] list-decimal list-inside">
            <li>Tap the <strong>Share</strong> button in your Safari toolbar.</li>
            <li>Scroll down and select <strong>Add to Home Screen</strong>.</li>
            <li>Tap <strong>Add</strong> in the top corner.</li>
          </ol>
          <div className="mt-5 flex justify-end">
            <Button variant="primary" size="sm" onClick={() => setShowIOSGuide(false)}>
              Done
            </Button>
          </div>
        </Modal>
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:right-auto z-50 flex items-center gap-2.5 rounded-[12px] bg-[#92400E] text-white px-4 py-2.5 text-sm font-medium shadow-lg"
    >
      <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>You are offline. Reconnect to sign in or save changes.</span>
    </div>
  );
}
