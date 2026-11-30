import { useState, useCallback } from 'react';

export type ToastSeverity = 'success' | 'error' | 'warning' | 'info';

export interface ToastState {
  open: boolean;
  message: string;
  severity: ToastSeverity;
  autoHideDuration: number;
}

interface ShowToastOptions {
  autoHideDuration?: number;
}

const DEFAULT_AUTO_HIDE_DURATION = 4000;

export function useToastNotification(defaultAutoHideDuration: number = DEFAULT_AUTO_HIDE_DURATION) {
  const [toast, setToast] = useState<ToastState>({
    open: false,
    message: '',
    severity: 'success',
    autoHideDuration: defaultAutoHideDuration,
  });

  const hideToast = useCallback(() => {
    setToast((currentToast) => ({
      ...currentToast,
      open: false,
    }));
  }, []);

  const showToast = useCallback((
    message: string,
    severity: ToastSeverity,
    options: ShowToastOptions = {},
  ) => {
    setToast({
      open: true,
      message,
      severity,
      autoHideDuration: options.autoHideDuration ?? defaultAutoHideDuration,
    });
  }, [defaultAutoHideDuration]);

  const showSuccess = useCallback((message: string, options?: ShowToastOptions) => showToast(message, 'success', options), [showToast]);
  const showError = useCallback((message: string, options?: ShowToastOptions) => showToast(message, 'error', options), [showToast]);
  const showWarning = useCallback((message: string, options?: ShowToastOptions) => showToast(message, 'warning', options), [showToast]);
  const showInfo = useCallback((message: string, options?: ShowToastOptions) => showToast(message, 'info', options), [showToast]);

  return {
    toast,
    hideToast,
    showToast,
    showSuccess,
    showError,
    showWarning,
    showInfo,
  };
}