import React from 'react';
import { Stepper, Step, StepLabel } from '@mui/material';

interface BookingStepperProps {
  activeStep: number;
  steps: readonly string[];
}

export const BookingStepper: React.FC<BookingStepperProps> = ({ activeStep, steps }) => {
  return (
    <Stepper 
      activeStep={activeStep} 
      className="mb-6 mt-4"
      sx={{
        '& .MuiStepConnector-line': {
          borderColor: 'var(--border-primary)'
        },
        '& .MuiStepIcon-root': {
          color: 'var(--surface-secondary)',
          '&.Mui-active': {
            color: 'var(--accent-primary)'
          },
          '&.Mui-completed': {
            color: 'var(--accent-primary)'
          }
        }
      }}
    >
      {steps.map((label) => (
        <Step key={label}>
          <StepLabel
            sx={{
              "& .MuiStepLabel-label": {
                color: "var(--text-secondary)",
                fontSize: '1rem',
                fontWeight: 500,
                "&.Mui-active": {
                  color: "var(--accent-primary)",
                  fontWeight: 'bold',
                  fontSize: '1.1rem'
                },
                "&.Mui-completed": {
                  color: "var(--accent-primary)",
                  fontWeight: 600
                },
              },
            }}
          >
            {label}
          </StepLabel>
        </Step>
      ))}
    </Stepper>
  );
};
