import ToastNotification from './ToastNotification';
import type { ToastState } from '../hooks/useToastNotification';

interface PageToastProps {
  toast: ToastState;
  onClose: () => void;
}

function PageToast({ toast, onClose }: PageToastProps) {
  return (
    <ToastNotification
      open={toast.open}
      message={toast.message}
      severity={toast.severity}
      autoHideDuration={toast.autoHideDuration}
      onClose={onClose}
    />
  );
}

export default PageToast;