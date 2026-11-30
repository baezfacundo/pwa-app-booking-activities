import React from 'react';
import { Box, Button } from '@mui/material';

interface BookingActionsProps {
  activeStep: number;
  stepsLength: number;
  onBack: () => void;
  onConfirm: () => void;
}

export const BookingActions: React.FC<BookingActionsProps> = ({
  activeStep,
  stepsLength,
  onBack,
  onConfirm,
}) => {
  return (
    <Box
      sx={{
        width: '100%',
        backgroundColor: 'var(--bg-secondary)',
        borderTop: '0.0625rem solid var(--border-primary)',
        pt: { xs: 1.5, sm: 3 },
        pb: { xs: 'max(1rem, env(safe-area-inset-bottom))', sm: 3 },
        px: { xs: 2, sm: 3 }
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5, width: '100%' }}>
        {activeStep > 0 && (
          <Button
            onClick={onBack}
            variant="outlined"
            sx={{
              borderColor: "var(--border-primary)",
              borderWidth: '0.125rem',
              color: "var(--text-secondary)",
              px: 4,
              py: 1.5,
              fontSize: '1rem',
              fontWeight: 'bold',
              borderRadius: 'var(--radius-md)',
              "&:hover": {
                borderColor: "var(--text-secondary)",
                bgcolor: "var(--disabled-overlay)",
              },
            }}
          >
            Atrás
          </Button>
        )}
        {activeStep === stepsLength - 1 && (
          <Button
            onClick={onConfirm}
            variant="contained"
            fullWidth
            sx={{
              backgroundColor: "var(--accent-primary)",
              color: "var(--button-text)",
              fontWeight: "bold",
              py: 1.5,
              fontSize: '1.1rem',
              borderRadius: 'var(--radius-md)',
              boxShadow: 'var(--shadow-medium)',
              "&:hover": {
                backgroundColor: "var(--accent-secondary)",
                boxShadow: 'var(--shadow-strong)',
              },
            }}
          >
            Confirmar Reserva
          </Button>
        )}
      </Box>
    </Box>
  );
};
