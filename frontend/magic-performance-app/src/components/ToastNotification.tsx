import { Snackbar, Alert } from '@mui/material';

interface ToastNotificationProps {
  open: boolean;
  message: string;
  severity: 'success' | 'error' | 'warning' | 'info';
  onClose: () => void;
  autoHideDuration?: number;
}

const severityStyles = {
  success: {
    backgroundColor: 'var(--accent-primary)',
    borderColor: 'var(--accent-secondary)',
  },
  error: {
    backgroundColor: '#e07a7a',
    borderColor: '#c96b6b',
  },
  warning: {
    backgroundColor: '#d97706',
    borderColor: '#b45309',
  },
  info: {
    backgroundColor: '#2563eb',
    borderColor: '#1d4ed8',
  },
} as const;

function ToastNotification({ 
  open, 
  message, 
  severity, 
  onClose,
  autoHideDuration = 4000 
}: ToastNotificationProps) {
  const currentSeverityStyle = severityStyles[severity];

  return (
    <Snackbar
      open={open}
      autoHideDuration={autoHideDuration}
      onClose={onClose}
      anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      sx={{ top: '90px !important' }}
    >
      <Alert 
        onClose={onClose} 
        severity={severity}
        variant="filled"
        sx={{
          bgcolor: currentSeverityStyle.backgroundColor,
          color: '#ffffff',
          borderRadius: '12px',
          fontWeight: 600,
          fontSize: '1rem',
          boxShadow: 'var(--shadow-strong)',
          border: '2px solid',
          borderColor: currentSeverityStyle.borderColor,
          minWidth: '300px',
          alignItems: 'center',
          '& .MuiAlert-icon': {
            color: '#ffffff',
            fontSize: '1.5rem',
            alignItems: 'center'
          },
          '& .MuiAlert-message': {
            display: 'flex',
            alignItems: 'center',
            padding: '8px 0'
          },
          '& .MuiAlert-action': {
            alignItems: 'center',
            paddingTop: 0,
            paddingBottom: 0,
            '& .MuiIconButton-root': {
              color: '#ffffff',
              '&:hover': {
                backgroundColor: 'rgba(255, 255, 255, 0.2)'
              }
            }
          }
        }}
      >
        {message}
      </Alert>
    </Snackbar>
  );
}

export default ToastNotification;
