import type { ReactNode } from 'react';
import { Container, Paper } from '@mui/material';
import type { Theme } from '@mui/material/styles';
import type { SystemStyleObject } from '@mui/system';

interface AuthCardLayoutProps {
  children: ReactNode;
  maxWidth?: 'xs' | 'sm' | 'md';
  containerClassName?: string;
  cardClassName?: string;
  cardSx?: SystemStyleObject<Theme>;
}

const BASE_CARD_SX: SystemStyleObject<Theme> = {
  backgroundColor: 'var(--surface-primary)',
  border: '1px solid var(--border-primary)',
  boxShadow: 'var(--shadow-soft)',
  transition: 'var(--transition-theme)',
};

function AuthCardLayout({
  children,
  maxWidth = 'sm',
  containerClassName = 'w-full animate-fade-in',
  cardClassName = 'themed-card glass-effect w-full max-w-md mx-auto p-8 sm:p-10 animate-slide-up',
  cardSx,
}: AuthCardLayoutProps) {
  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 transition-all duration-300"
      style={{ backgroundColor: 'var(--bg-primary)', transition: 'var(--transition-theme)' }}
    >
      <Container maxWidth={maxWidth} className={containerClassName}>
        <Paper elevation={0} className={cardClassName} sx={{ ...BASE_CARD_SX, ...(cardSx ?? {}) }}>
          {children}
        </Paper>
      </Container>
    </div>
  );
}

export default AuthCardLayout;