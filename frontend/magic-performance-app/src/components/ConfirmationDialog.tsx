import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Paper,
  Box,
} from '@mui/material';
import { Cancel, AccessTime, CheckCircle, Close, HelpOutline } from '@mui/icons-material';
import { STATUS_COLORS } from '../helpers/constants';
import { formatTrainingDate } from '../helpers/dayUtils';
import type { AdminDayDetails } from '../interfaces/AdminInterfaces';

interface ConfirmationDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  details?: React.ReactNode;
  icon?: React.ReactNode;
}

function ConfirmationDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  details,
  icon,
}: ConfirmationDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      sx={{
        '& .MuiDialog-paper': {
          backgroundColor: 'var(--surface-primary)',
          border: '1px solid var(--border-primary)',
          borderRadius: 'var(--radius-xl)',
          boxShadow: 'var(--shadow-strong)',
        },
      }}
    >
      <DialogTitle
        sx={{
          background:
            'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
          borderBottom: '0.0625rem solid var(--border-primary)',
          py: 3,
          display: 'flex',
          alignItems: 'center',
          gap: 2,
        }}
      >
        {icon || <HelpOutline sx={{ color: 'white', fontSize: 32 }} />}
        <Typography variant="h6" sx={{ color: 'white', fontWeight: 'bold' }}>
          {title}
        </Typography>
      </DialogTitle>

      <DialogContent sx={{ px: 4, pt: 3, pb: 2.5 }}>
        <Typography
          variant="h6"
          sx={{
            color: 'var(--text-primary)',
            mb: 2,
            textAlign: 'center',
          }}
        >
          {message}
        </Typography>

        {details}

        <Typography
          variant="body2"
          sx={{
            color: 'var(--text-secondary)',
            textAlign: 'center',
            mt: 3,
            fontStyle: 'italic',
          }}
        >
          Esta acción no se puede deshacer
        </Typography>
      </DialogContent>

      <DialogActions sx={{ px: 3, pt: 1.25, pb: 2.25, gap: 2, justifyContent: 'flex-end' }}>
        <Button
          onClick={onClose}
          variant="outlined"
          sx={{
            color: 'var(--text-secondary)',
            borderColor: 'var(--border-primary)',
            '&:hover': {
              backgroundColor: 'rgba(128,128,128,0.1)',
              borderColor: 'var(--border-accent)',
            },
            px: 4,
            py: 1.5,
            fontWeight: 600,
          }}
        >
          {cancelText}
        </Button>
        <Button
          onClick={onConfirm}
          variant="contained"
          sx={{
            bgcolor: '#ef4444',
            color: '#ffffff',
            fontWeight: 'bold',
            px: 4,
            py: 1.5,
            '&:hover': {
              bgcolor: '#dc2626',
              color: '#ffffff',
            },
          }}
        >
          {confirmText}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// Specialized component for training cancellation
interface TrainingCancellationDetails {
  day: string;
  time: string;
  date: string;
}

export function TrainingCancellationDialog({
  open,
  onClose,
  onConfirm,
  trainingDetails,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  trainingDetails: TrainingCancellationDetails | null;
}) {
  const details = trainingDetails ? (
    <Paper
      sx={{
        bgcolor: 'var(--surface-secondary)',
        borderRadius: '0.75rem',
        p: 3,
        border: '0.0625rem solid var(--border-primary)',
        textAlign: 'center',
      }}
    >
      <Typography
        variant="h5"
        sx={{
          color: 'var(--accent-primary)',
          fontWeight: 'bold',
          mb: 1,
        }}
      >
        {trainingDetails.day}
      </Typography>
      <Typography
        variant="h6"
        sx={{
          color: 'var(--text-secondary)',
          mb: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 1,
        }}
      >
        <AccessTime />
        {trainingDetails.time}
      </Typography>
      <Typography
        variant="body1"
        sx={{
          color: 'var(--text-secondary)',
          fontWeight: 500,
        }}
      >
        {formatTrainingDate(trainingDetails.date)}
      </Typography>
    </Paper>
  ) : null;

  return (
    <ConfirmationDialog
      open={open}
      onClose={onClose}
      onConfirm={onConfirm}
      title="Cancelar Entrenamiento"
      message="¿Estás seguro que quieres cancelar tu entrenamiento?"
      confirmText="Sí, cancelar entrenamiento"
      cancelText="No, mantener"
      details={details}
      icon={<Cancel sx={{ color: 'white', fontSize: 32 }} />}
    />
  );
}

// Specialized component for user deletion
interface UserDeletionDetails {
  name: string;
  surname: string;
  email: string;
}

export function UserDeletionDialog({
  open,
  onClose,
  onConfirm,
  userDetails,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  userDetails: UserDeletionDetails | null;
}) {
  const details = userDetails ? (
    <Paper
      sx={{
        bgcolor: 'var(--surface-secondary)',
        borderRadius: '0.75rem',
        p: 3,
        border: '0.0625rem solid var(--border-primary)',
        textAlign: 'center',
      }}
    >
      <Typography
        variant="h5"
        sx={{
          color: 'var(--accent-primary)',
          fontWeight: 'bold',
          mb: 1,
        }}
      >
        {userDetails.name} {userDetails.surname}
      </Typography>
      <Typography
        variant="body1"
        sx={{
          color: 'var(--text-secondary)',
          fontWeight: 500,
        }}
      >
        {userDetails.email}
      </Typography>
    </Paper>
  ) : null;

  return (
    <ConfirmationDialog
      open={open}
      onClose={onClose}
      onConfirm={onConfirm}
      title="Eliminar Usuario Permanentemente"
      message="¿Estás seguro que quieres eliminar este usuario permanentemente?"
      confirmText="Sí, eliminar usuario"
      cancelText="No, mantener"
      details={details}
      icon={<Cancel sx={{ color: 'white', fontSize: 32 }} />}
    />
  );
}

// Specialized component for viewing training information (completed/cancelled)
interface TrainingInfoDetails {
  day: string;
  time: string;
  date: string;
  status: 'completed' | 'cancelled';
}

export function TrainingInfoDialog({
  open,
  onClose,
  trainingDetails,
}: {
  open: boolean;
  onClose: () => void;
  trainingDetails: TrainingInfoDetails | null;
}) {
  const statusConfig = {
    completed: {
      icon: <CheckCircle sx={{ color: 'white', fontSize: 32 }} />,
      title: 'Entrenamiento Completado',
      statusText: 'Completado',
      statusColor: STATUS_COLORS.completed,
    },
    cancelled: {
      icon: <Cancel sx={{ color: 'white', fontSize: 32 }} />,
      title: 'Entrenamiento Cancelado',
      statusText: 'Cancelado',
      statusColor: STATUS_COLORS.cancelled,
    },
  };

  const config = trainingDetails ? statusConfig[trainingDetails.status] : statusConfig.completed;

  const details = trainingDetails ? (
    <Paper
      sx={{
        bgcolor: 'var(--surface-secondary)',
        borderRadius: '0.75rem',
        p: 3,
        mt: 2,
        border: '0.0625rem solid var(--border-primary)',
        textAlign: 'center',
      }}
    >
      <Typography
        variant="h5"
        sx={{
          color: 'var(--accent-primary)',
          fontWeight: 'bold',
          mb: 1,
        }}
      >
        {trainingDetails.day}
      </Typography>
      <Typography
        variant="h6"
        sx={{
          color: 'var(--text-secondary)',
          mb: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 1,
        }}
      >
        <AccessTime />
        {trainingDetails.time}
      </Typography>
      <Typography
        variant="body1"
        sx={{
          color: 'var(--text-secondary)',
          fontWeight: 500,
          mb: 2,
        }}
      >
        {formatTrainingDate(trainingDetails.date)}
      </Typography>
      <Box
        sx={{
          display: 'inline-block',
          px: 3,
          py: 1,
          borderRadius: '0.5rem',
          bgcolor: config.statusColor,
          color: 'white',
          fontWeight: 'bold',
        }}
      >
        {config.statusText}
      </Box>
    </Paper>
  ) : null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      sx={{
        '& .MuiDialog-paper': {
          backgroundColor: 'var(--surface-primary)',
          border: '1px solid var(--border-primary)',
          borderRadius: 'var(--radius-xl)',
          boxShadow: 'var(--shadow-strong)',
        },
      }}
    >
      <DialogTitle
        sx={{
          background:
            'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
          borderBottom: '0.0625rem solid var(--border-primary)',
          py: 3,
          display: 'flex',
          alignItems: 'center',
          gap: 2,
        }}
      >
        {config.icon}
        <Typography variant="h6" sx={{ color: 'white', fontWeight: 'bold' }}>
          {config.title}
        </Typography>
      </DialogTitle>

      <DialogContent sx={{ px: 4, pt: 3, pb: 2.5 }}>
        {details}
      </DialogContent>

      <DialogActions sx={{ px: 3, pt: 1.25, pb: 2.25, justifyContent: 'flex-end' }}>
        <Button
          onClick={onClose}
          variant="contained"
          startIcon={<Close />}
          sx={{
            bgcolor: 'var(--accent-primary)',
            color: '#ffffff',
            fontWeight: 'bold',
            px: 4,
            py: 1.5,
            '&:hover': {
              bgcolor: 'var(--accent-secondary)',
              color: '#ffffff',
            },
          }}
        >
          Cerrar
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default ConfirmationDialog;

// Specialized read-only dialog for admin: shows all time slots for a day with their status (no action buttons)
export function AdminDayInfoDialog({
  open,
  onClose,
  dayDetails,
}: {
  open: boolean;
  onClose: () => void;
  dayDetails: AdminDayDetails | null;
}) {
  if (!dayDetails) {
    return null;
  }

  const { date, regularSlots, cancelException, extraException, isPast } = dayDetails;
  const hasCancelException = cancelException !== null;
  const extraSlots = (extraException?.timeSlots ?? []).slice().sort();
  const hasExtraSlots = extraSlots.length > 0;
  const hasRegularSlots = regularSlots.length > 0;
  const [yearString, monthString, dayString] = date.split('-');
  const year = Number(yearString);
  const month = Number(monthString);
  const day = Number(dayString);
  const isValidDate = Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day);
  const now = new Date();
  const isSelectedDayToday = isValidDate
    && now.getFullYear() === year
    && now.getMonth() + 1 === month
    && now.getDate() === day;

  const getSlotStatus = (time: string) => {
    if (isPast) {
      return {
        color: STATUS_COLORS.completed,
        text: 'Completado',
      };
    }

    if (!isSelectedDayToday) {
      return {
        color: STATUS_COLORS.upcoming,
        text: 'Próximo',
      };
    }

    const [hourString, minuteString] = time.split(':');
    const hour = Number(hourString);
    const minute = Number(minuteString);
    const isValidTime = Number.isInteger(hour) && Number.isInteger(minute)
      && hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;

    if (!isValidTime) {
      return {
        color: STATUS_COLORS.upcoming,
        text: 'Próximo',
      };
    }

    const slotDate = new Date(year, month - 1, day, hour, minute, 0, 0);
    const hasStarted = slotDate <= now;
    return {
      color: hasStarted ? STATUS_COLORS.completed : STATUS_COLORS.upcoming,
      text: hasStarted ? 'Completado' : 'Próximo',
    };
  };

  const titleIcon = hasCancelException
    ? <Cancel sx={{ color: 'white', fontSize: 32 }} />
    : <CheckCircle sx={{ color: 'white', fontSize: 32 }} />;
  const titleText = hasCancelException && !hasRegularSlots && !hasExtraSlots
    ? 'Clase Cancelada'
    : 'Horarios del Día';

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      sx={{
        '& .MuiDialog-paper': {
          backgroundColor: 'var(--surface-primary)',
          border: '1px solid var(--border-primary)',
          borderRadius: 'var(--radius-xl)',
          boxShadow: 'var(--shadow-strong)',
        },
      }}
    >
      <DialogTitle
        sx={{
          background: 'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
          borderBottom: '0.0625rem solid var(--border-primary)',
          py: 3,
          display: 'flex',
          alignItems: 'center',
          gap: 2,
        }}
      >
        {titleIcon}
        <Typography variant="h6" sx={{ color: 'white', fontWeight: 'bold' }}>
          {titleText}
        </Typography>
      </DialogTitle>

      <DialogContent sx={{ px: 4, pt: 3, pb: 2.5 }}>
        {/* Formatted date */}
        <Typography
          variant="body1"
          sx={{
            color: 'var(--text-secondary)',
            mb: 2,
            mt: 2,
            textAlign: 'center',
            fontWeight: 500,
          }}
        >
          {formatTrainingDate(date)}
        </Typography>

        {/* Cancel exception notice */}
        {hasCancelException && (
          <Paper
            sx={{
              bgcolor: `${STATUS_COLORS.cancelled}20`,
              borderRadius: '0.75rem',
              p: 2,
              mb: 2,
              border: `1px solid ${STATUS_COLORS.cancelled}`,
              textAlign: 'center',
            }}
          >
            <Typography variant="body1" sx={{ color: STATUS_COLORS.cancelled, fontWeight: 'bold' }}>
              Clase Cancelada
            </Typography>
            {cancelException?.reason && (
              <Typography variant="body2" sx={{ color: 'var(--text-secondary)', mt: 0.5 }}>
                {cancelException.reason}
              </Typography>
            )}
          </Paper>
        )}

        {/* Regular weekly slots */}
        {hasRegularSlots && (
          <Box sx={{ mb: hasExtraSlots ? 2 : 0 }}>
            <Typography variant="body2" sx={{ color: 'var(--text-secondary)', mb: 1, fontWeight: 600 }}>
              Horarios regulares
            </Typography>
            {regularSlots.map((time) => {
              const slotStatus = getSlotStatus(time);
              return (
                <Box
                  key={time}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    py: 1,
                    px: 2,
                    mb: 0.75,
                    borderRadius: '0.5rem',
                    bgcolor: 'var(--surface-secondary)',
                    border: '1px solid var(--border-primary)',
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <AccessTime sx={{ fontSize: 18, color: 'var(--text-secondary)' }} />
                    <Typography variant="body2" sx={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                      {time}
                    </Typography>
                  </Box>
                  <Box
                    sx={{
                      px: 1.5,
                      py: 0.5,
                      borderRadius: '0.375rem',
                      bgcolor: hasCancelException ? STATUS_COLORS.cancelled : slotStatus.color,
                      color: 'white',
                      fontSize: '0.7rem',
                      fontWeight: 'bold',
                    }}
                  >
                    {hasCancelException ? 'Cancelado' : slotStatus.text}
                  </Box>
                </Box>
              );
            })}
          </Box>
        )}

        {/* Extra-class slots */}
        {hasExtraSlots && (
          <Box>
            <Typography variant="body2" sx={{ color: 'var(--text-secondary)', mb: 1, fontWeight: 600 }}>
              Clase extra
            </Typography>
            {extraSlots.map((time) => {
              const slotStatus = getSlotStatus(time);
              return (
                <Box
                  key={time}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    py: 1,
                    px: 2,
                    mb: 0.75,
                    borderRadius: '0.5rem',
                    bgcolor: 'var(--surface-secondary)',
                    border: '1px solid var(--border-primary)',
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <AccessTime sx={{ fontSize: 18, color: 'var(--text-secondary)' }} />
                    <Typography variant="body2" sx={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                      {time}
                    </Typography>
                  </Box>
                  <Box
                    sx={{
                      px: 1.5,
                      py: 0.5,
                      borderRadius: '0.375rem',
                      bgcolor: slotStatus.color,
                      color: 'white',
                      fontSize: '0.7rem',
                      fontWeight: 'bold',
                    }}
                  >
                    {slotStatus.text}
                  </Box>
                </Box>
              );
            })}
          </Box>
        )}

        {/* Cancel exception on a non-training day with no extra slots */}
        {hasCancelException && !hasRegularSlots && !hasExtraSlots && (
          <Typography
            variant="body2"
            sx={{
              color: 'var(--text-secondary)',
              textAlign: 'center',
              fontStyle: 'italic',
              mt: 1,
            }}
          >
            No hay horarios configurados para este día
          </Typography>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, pt: 1.25, pb: 2.25, justifyContent: 'flex-end' }}>
        <Button
          onClick={onClose}
          variant="contained"
          startIcon={<Close />}
          sx={{
            bgcolor: 'var(--accent-primary)',
            color: '#ffffff',
            fontWeight: 'bold',
            px: 4,
            py: 1.5,
            '&:hover': {
              bgcolor: 'var(--accent-secondary)',
              color: '#ffffff',
            },
          }}
        >
          Cerrar
        </Button>
      </DialogActions>
    </Dialog>
  );
}
