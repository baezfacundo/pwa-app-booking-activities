import type { ReactNode } from 'react';
import { Box, Paper } from '@mui/material';
import type { Theme } from '@mui/material/styles';
import type { SystemStyleObject } from '@mui/system';
import type { ToastState } from '../hooks/useToastNotification';
import { PAGE_CONTAINER_SX, PAGE_CARD_SX } from '../helpers/styleConstants';
import PageToast from './PageToast';

interface AppPageScaffoldProps {
  children: ReactNode;
  topContent?: ReactNode;
  pageSx?: SystemStyleObject<Theme>;
  containerSx?: SystemStyleObject<Theme>;
  cardSx?: SystemStyleObject<Theme>;
  pageClassName?: string;
  containerClassName?: string;
  cardClassName?: string;
  toast?: ToastState;
  onToastClose?: () => void;
}

function AppPageScaffold({
  children,
  topContent,
  pageSx,
  containerSx,
  cardSx,
  pageClassName = 'app-page-shell px-4',
  containerClassName = 'max-w-6xl mx-auto',
  cardClassName = 'app-page-card themed-card glass-effect animate-fade-in',
  toast,
  onToastClose,
}: AppPageScaffoldProps) {
  return (
    <Box className={pageClassName} sx={{ ...PAGE_CONTAINER_SX, ...(pageSx ?? {}) }}>
      <Box className={containerClassName} sx={containerSx}>
        {topContent}
        <Paper elevation={0} className={cardClassName} sx={{ ...PAGE_CARD_SX, ...(cardSx ?? {}) }}>
          {children}
        </Paper>
      </Box>

      {toast && onToastClose ? <PageToast toast={toast} onClose={onToastClose} /> : null}
    </Box>
  );
}

export default AppPageScaffold;