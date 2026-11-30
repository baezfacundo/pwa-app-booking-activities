import React from 'react';
import { Box, Typography, IconButton } from '@mui/material';
import { Close } from '@mui/icons-material';

interface BookingHeaderProps {
  onClose: () => void;
}

export const BookingHeader: React.FC<BookingHeaderProps> = ({ onClose }) => {
  return (
    <Box
      sx={{
        background: 'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
        borderBottom: '0.0625rem solid var(--border-primary)',
        pt: { xs: 'max(0.75rem, env(safe-area-inset-top))', sm: 3 },
        pb: { xs: 1.5, sm: 3 },
        px: 3
      }}
    >
      <Box className="flex items-center justify-between">
        <Typography 
          variant="h4" 
          sx={{
            color: 'white',
            fontWeight: 'bold',
            fontSize: { xs: '1.5rem', sm: '1.75rem', md: '2rem' },
            textShadow: 'var(--text-shadow-dark)'
          }}
        >
          Reservar Entrenamiento
        </Typography>
        <IconButton 
          onClick={onClose} 
          sx={{
            color: 'white',
            backgroundColor: 'var(--overlay-light)',
            '&:hover': {
              backgroundColor: 'var(--overlay-light-hover)'
            }
          }}
        >
          <Close />
        </IconButton>
      </Box>
    </Box>
  );
};
