import { Box, Typography, type SxProps, type Theme } from '@mui/material';
import type { ReactNode } from 'react';

interface PageHeroHeaderProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  hero?: ReactNode;
  sx?: SxProps<Theme>;
  subtitleSx?: SxProps<Theme>;
  showAccentDivider?: boolean;
}

interface PageHeroIconProps {
  children: ReactNode;
  sx?: SxProps<Theme>;
}

export function PageHeroIcon({ children, sx }: PageHeroIconProps) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
      <Box
        className="app-page-hero-icon"
        sx={[
          {
            width: { xs: 64, sm: 72, lg: 68 },
            height: { xs: 64, sm: 72, lg: 68 },
            borderRadius: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          },
          ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
        ]}
      >
        {children}
      </Box>
    </Box>
  );
}

function PageHeroHeader({ title, subtitle, hero, sx, subtitleSx, showAccentDivider = false }: PageHeroHeaderProps) {
  return (
    <Box
      className="app-page-header"
      sx={[
        {
          textAlign: 'center',
          mb: { xs: 4, sm: 6, md: 8, lg: 5 },
          ...(showAccentDivider
            ? {
                '&::after': {
                  content: '""',
                  display: 'block',
                  width: '3.75rem',
                  height: '0.25rem',
                  background: 'linear-gradient(90deg, var(--accent-primary), var(--color-success))',
                  margin: '1rem auto 0',
                  borderRadius: '0.125rem',
                },
              }
            : {}),
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    >
      {hero}
      {title ? (
        <Typography
          variant="h3"
          sx={{
            color: 'var(--text-primary)',
            fontWeight: 'bold',
            mb: { xs: 1.5, sm: 1.5, lg: 1 },
            fontSize: { xs: '1.35rem', sm: '1.8rem', md: '2.1rem' },
          }}
        >
          {title}
        </Typography>
      ) : null}
      {subtitle ? (
        <Typography
          variant="h6"
          sx={[
            {
              color: 'var(--text-secondary)',
              fontSize: { xs: '0.95rem', sm: '1.1rem', md: '1.05rem' },
              lineHeight: 1.45,
              maxWidth: '37.5rem',
              mx: 'auto',
            },
            ...(Array.isArray(subtitleSx) ? subtitleSx : subtitleSx ? [subtitleSx] : []),
          ]}
        >
          {subtitle}
        </Typography>
      ) : null}
    </Box>
  );
}

export default PageHeroHeader;