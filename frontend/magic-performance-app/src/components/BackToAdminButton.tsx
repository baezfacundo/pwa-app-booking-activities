import { Box, Typography } from '@mui/material';
import { ArrowBack } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../helpers/constants';

interface BackToAdminButtonProps {
  /** Override the destination — defaults to ROUTES.ADMIN */
  to?: string;
  /** Override the label — defaults to "Volver al Panel de Administración" */
  label?: string;
}

export function BackToAdminButton({ to = ROUTES.ADMIN, label = 'Volver al Panel de Administración' }: BackToAdminButtonProps) {
  const navigate = useNavigate();

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        mb: 3,
        cursor: 'pointer',
      }}
      onClick={() => navigate(to)}
    >
      <ArrowBack sx={{ color: 'var(--accent-primary)', '&:hover': { opacity: 0.8 } }} />
      <Typography variant="h6" sx={{ color: 'var(--text-primary)' }}>
        {label}
      </Typography>
    </Box>
  );
}
