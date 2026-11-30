import React, { useState, useEffect } from 'react';
import './InstallPWABanner.css';
import { consoleLog } from '../helpers/consoleLogger';
import { LogType } from '../helpers/constants';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

interface IOSNavigator extends Navigator {
  standalone?: boolean;
}

const InstallPWABanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    let timer: number | null = null;
    
    // Safety check for browser environment
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
      return;
    }

    try {
      // Check if it's iOS
      const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent);
      setIsIOS(isIOSDevice);

      // Check if app is already installed
      const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
      const isInWebAppiOS = (window.navigator as IOSNavigator).standalone === true;
      
      if (isStandalone || isInWebAppiOS) {
        return; // App is already installed
      }

      // Check if banner was dismissed
      const bannerDismissed = localStorage.getItem('pwa-banner-dismissed');
      if (bannerDismissed) {
        const dismissalTime = parseInt(bannerDismissed, 10);
        const sevenDaysInMs = 7 * 24 * 60 * 60 * 1000;
        
        if (Date.now() - dismissalTime < sevenDaysInMs) {
          return; // Still within dismissal period
        } else {
          // Dismissal period expired, remove it
          localStorage.removeItem('pwa-banner-dismissed');
        }
      }

      // Listen for the beforeinstallprompt event
      const handleBeforeInstallPrompt = (e: Event) => {
        e.preventDefault();
        setDeferredPrompt(e as BeforeInstallPromptEvent);
        setShowBanner(true);
      };

      // For iOS, show banner after a delay
      if (isIOSDevice && !isInWebAppiOS) {
        timer = setTimeout(() => {
          setShowBanner(true);
        }, 3000);
      } else {
        // Only add event listener for non-iOS devices
        window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      }

      // Cleanup function
      return () => {
        if (timer) {
          clearTimeout(timer);
        }
        window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      };
    } catch (error) {
      consoleLog(LogType.ERROR, 'Error in InstallPWABanner', error);
    }
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      
      if (outcome === 'accepted') {
        consoleLog(LogType.INFO, 'User accepted the install prompt');
      }
      
      setDeferredPrompt(null);
      setShowBanner(false);
    }
  };

  const handleDismiss = () => {
    setShowBanner(false);
    const dismissalTime = Date.now();
    localStorage.setItem('pwa-banner-dismissed', dismissalTime.toString());
  };

  if (!mounted || !showBanner) return null;

  return (
    <div className="pwa-banner">
      <div className="pwa-banner-content">
        <button 
          onClick={handleDismiss}
          className="pwa-dismiss-btn"
          aria-label="Cerrar"
        >
          ✕
        </button>
        <div className="pwa-banner-text">
          <h4>Instalar Magic Performance App</h4>
          <p>
            {isIOS 
              ? 'Agrégala a tu pantalla de inicio para una mejor experiencia'
              : 'Instala nuestra app para acceso rápido y mejor rendimiento'
            }
          </p>
        </div>
        <div className="pwa-banner-actions">
          {isIOS ? (
            <div className="ios-instructions">
              <p>Toca el botón Compartir <span>⬆️</span> y luego "Agregar a Inicio"</p>
            </div>
          ) : (
            <button 
              onClick={handleInstallClick}
              className="pwa-install-btn"
              disabled={!deferredPrompt}
            >
              Instalar
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default InstallPWABanner;