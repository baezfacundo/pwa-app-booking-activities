import { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import mpLogo from '../assets/mp-logo.png';

// Splash screen timing constants
const MIN_DISPLAY_TIME_MS = 1500; // Minimum time to display splash screen
const FADE_OUT_DURATION_MS = 300; // Duration of fade-out animation
const LOAD_FALLBACK_TIMEOUT_MS = 4000; // Fallback if window load never fires

interface SplashScreenProps {
  onLoadComplete?: () => void;
}

export default function SplashScreen({ onLoadComplete }: SplashScreenProps) {
  const [isVisible, setIsVisible] = useState(true);
  const [isFadingOut, setIsFadingOut] = useState(false);

  useEffect(() => {
    const startTime = Date.now();
    let visibilityTimeout: ReturnType<typeof setTimeout> | null = null;
    let completeTimeout: ReturnType<typeof setTimeout> | null = null;
    let fallbackTimeout: ReturnType<typeof setTimeout> | null = null;
    let hasStartedExit = false;

    // Wait for the app to be ready
    const checkReady = () => {
      if (hasStartedExit) {
        return;
      }
      hasStartedExit = true;

      const elapsed = Date.now() - startTime;
      const remainingTime = Math.max(0, MIN_DISPLAY_TIME_MS - elapsed);

      visibilityTimeout = setTimeout(() => {
        setIsFadingOut(true);
        
        // Wait for fade-out animation to complete before calling onLoadComplete
        completeTimeout = setTimeout(() => {
          setIsVisible(false);
          if (onLoadComplete) {
            onLoadComplete();
          }
        }, FADE_OUT_DURATION_MS);
      }, remainingTime);
    };

    // Check if document is ready
    if (document.readyState === 'complete') {
      checkReady();
    } else {
      window.addEventListener('load', checkReady);
      fallbackTimeout = setTimeout(checkReady, LOAD_FALLBACK_TIMEOUT_MS);
    }

    // Cleanup function to prevent memory leaks
    return () => {
      window.removeEventListener('load', checkReady);
      if (visibilityTimeout) clearTimeout(visibilityTimeout);
      if (completeTimeout) clearTimeout(completeTimeout);
      if (fallbackTimeout) clearTimeout(fallbackTimeout);
    };
  }, [onLoadComplete]);

  if (!isVisible) {
    return null;
  }

  return (
    <Box
      role="status"
      aria-label="Loading Magic Performance application"
      sx={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100vw',
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#ffffff',
        zIndex: 9999,
        opacity: isFadingOut ? 0 : 1,
        transition: `opacity ${FADE_OUT_DURATION_MS}ms ease-out`,
      }}
    >
      <Box
        component="img"
        src={mpLogo}
        alt="Magic Performance logo"
        sx={{
          width: '200px',
          height: '200px',
          objectFit: 'contain',
          '@media (prefers-reduced-motion: reduce)': {
            animation: 'none',
          },
          '@media (prefers-reduced-motion: no-preference)': {
            animation: 'pulse 1.5s ease-in-out infinite',
          },
          '@keyframes pulse': {
            '0%, 100%': {
              transform: 'scale(1)',
              opacity: 1,
            },
            '50%': {
              transform: 'scale(1.05)',
              opacity: 0.8,
            },
          },
        }}
      />
      <Box
        sx={{
          mt: 3,
          fontSize: '24px',
          fontWeight: 600,
          color: '#2A4D7A',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        Magic Performance
      </Box>
    </Box>
  );
}
