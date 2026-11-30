import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  Typography,
  Button,
  Paper,
  Card,
  CardContent,
  Chip,
  Avatar,
  Grid,
  Divider,
  IconButton,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  useTheme,
  useMediaQuery,
} from "@mui/material";
import {
  CalendarToday,
  AccessTime,
  Cancel,
  FitnessCenter,
} from "@mui/icons-material";
import type { TimeSlot, BookingData, UserBooking, RosterSlotInfo } from '../interfaces/BookingInterfaces';
import { 
  APP_CONSTANTS, 
  BOOKING_STEPS,
} from '../helpers/constants';
import { useAuth } from '../context/AuthContext';
import { DAY_ID_BY_NAME, DAY_INDEX_BY_ID, DAY_NAME_BY_ID } from '../helpers/dayUtils';
import { formatTrainingDate } from '../helpers/dayUtils';
import { BookingHeader } from './booking/BookingHeader';
import { BookingStepper } from './booking/BookingStepper';
import { BookingStepContent } from './booking/BookingStepContent';
import { BookingActions } from './booking/BookingActions';
import { TrainingCancellationDialog } from './ConfirmationDialog';
import { weeklySlotsService } from '../services/weeklySlotsService';
import { userMovementService } from '../services/userMovementService';

interface BookingSystemProps {
  userBookings: UserBooking[];
  onCancelBooking: (booking: UserBooking) => Promise<void>;
  onAddBooking: (newBooking: UserBooking) => void;
  onBookingError?: (message: string) => void;
}

function BookingSystem({ userBookings, onCancelBooking, onAddBooking, onBookingError }: BookingSystemProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const { user } = useAuth();
  
  const [open, setOpen] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [bookingToCancel, setBookingToCancel] = useState<UserBooking | null>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [bookingData, setBookingData] = useState<BookingData>({
    day: "",
    timeSlot: null,
  });
  const [availableSlots, setAvailableSlots] = useState<Record<string, string[]>>({});
  const [defaultSlotCapacity, setDefaultSlotCapacity] = useState<number>(APP_CONSTANTS.DEFAULT_SESSION_CAPACITY);
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [rosterSlotsForDay, setRosterSlotsForDay] = useState<RosterSlotInfo[]>([]);

  const steps = useMemo(() => BOOKING_STEPS, []);

  const getBookingStatusMeta = (status: UserBooking['status']) => {
    switch (status) {
      case 'cancelled':
        return { label: 'Cancelado', backgroundColor: 'var(--status-error)' };
      case 'completed':
        return { label: 'Completado', backgroundColor: 'var(--color-success)' };
      case 'pending':
        return { label: 'Pendiente', backgroundColor: 'var(--status-pending)' };
      case 'confirmed':
      default:
        return { label: 'Confirmado', backgroundColor: 'var(--accent-primary)' };
    }
  };

  const bookedSlotKeys = useMemo(() => {
    return new Set(
      userBookings
        .filter((b) => b.status === 'confirmed' || b.status === 'pending')
        .map((b) => `${b.date}|${b.time}`)
    );
  }, [userBookings]);

  const availableDays = useMemo(() => {    return Object.entries(availableSlots)
      .filter(([, times]) => Array.isArray(times) && times.length > 0)
      .sort(([leftDay], [rightDay]) => {
        const leftIndex = DAY_INDEX_BY_ID[leftDay as keyof typeof DAY_INDEX_BY_ID] ?? 99;
        const rightIndex = DAY_INDEX_BY_ID[rightDay as keyof typeof DAY_INDEX_BY_ID] ?? 99;
        return leftIndex - rightIndex;
      })
      .map(([dayId]) => DAY_NAME_BY_ID[dayId as keyof typeof DAY_NAME_BY_ID] ?? dayId);
  }, [availableSlots]);

  const availableTimeSlots = useMemo<TimeSlot[]>(() => {
    if (!bookingData.day) {
      return [];
    }

    const dayId = DAY_ID_BY_NAME[bookingData.day as keyof typeof DAY_ID_BY_NAME];

    if (!dayId) {
      return [];
    }

    return (availableSlots[dayId] ?? []).map((time) => {
      const roster = rosterSlotsForDay.find((r) => r.time === time);
      const rosterCapacity = roster?.capacity;
      return {
        id: `${dayId}-${time}`,
        time,
        capacity:
          typeof rosterCapacity === 'number' && rosterCapacity > 0
            ? rosterCapacity
            : defaultSlotCapacity,
        enrolled: roster?.enrolled ?? [],
      };
    });
  }, [availableSlots, bookingData.day, defaultSlotCapacity, rosterSlotsForDay]);

  useEffect(() => {
    let cancelled = false;

    const loadWeeklySlots = async () => {
      if (!open) {
        return;
      }

      setIsLoadingAvailability(true);
      setAvailabilityError(null);

      try {
        const slots = await weeklySlotsService.getWeeklySlots();

        if (!cancelled) {
          setAvailableSlots(slots.availableSlots);
          setDefaultSlotCapacity(slots.defaultCapacity);
        }
      } catch (error) {
        console.error('Failed to load weekly slots:', error);

        if (!cancelled) {
          setAvailableSlots({});
          setDefaultSlotCapacity(APP_CONSTANTS.DEFAULT_SESSION_CAPACITY);
          setAvailabilityError('No se pudieron cargar los días disponibles. Intenta nuevamente.');
        }
      } finally {
        if (!cancelled) {
          setIsLoadingAvailability(false);
        }
      }
    };

    void loadWeeklySlots();

    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !bookingData.day) {
      setRosterSlotsForDay([]);
      return;
    }

    const dayId = DAY_ID_BY_NAME[bookingData.day as keyof typeof DAY_ID_BY_NAME];
    if (!dayId) return;

    let cancelled = false;
    void weeklySlotsService.getWeeklyRosterSlots(dayId).then((slots) => {
      if (!cancelled) setRosterSlotsForDay(slots);
    }).catch(() => {
      if (!cancelled) setRosterSlotsForDay([]);
    });

    return () => {
      cancelled = true;
    };
  }, [open, bookingData.day]);

  const handleNext = () => {
    setActiveStep((prevActiveStep) => prevActiveStep + 1);
  };

  const handleBack = () => {
    setActiveStep((prevActiveStep) => prevActiveStep - 1);
  };

  const handleDaySelect = (day: string) => {
    setBookingData({ ...bookingData, day });
    handleNext();
  };

  const handleTimeSlotSelect = (timeSlot: TimeSlot) => {
    setBookingData({ ...bookingData, timeSlot });
    handleNext();
  };

  const handleConfirmBooking = async () => {
    if (bookingData.day && bookingData.timeSlot && user) {
      const date = getNextDateForDay(bookingData.day);
      const fromSlot = `${date}|${bookingData.timeSlot.time}`;
      try {
        await userMovementService.createUserMovement({
          userId: user.id,
          movementType: 'enroll',
          fromSlot,
        });
      } catch (error) {
        const apiError = error as { response?: { data?: { error?: string } } };
        const message = apiError.response?.data?.error;
        if (message === 'WEEKLY_BOOKING_LIMIT_REACHED') {
          handleCloseDialog();
          onBookingError?.('Ya alcanzaste el límite de entrenamientos para esta semana.');
          return;
        }
        if (message !== 'User movement already exists for this user and slot') {
          setBookingError(message ?? 'No se pudo completar la reserva. Intenta nuevamente.');
          return;
        }
      }
      const newBooking: UserBooking = {
        id: fromSlot,
        day: bookingData.day,
        time: bookingData.timeSlot.time,
        date,
        status: "confirmed",
      };
      onAddBooking(newBooking);
      handleCloseDialog();
    }
  };

  const handleCloseDialog = () => {
    setOpen(false);
    setActiveStep(0);
    setBookingData({ day: "", timeSlot: null });
    setAvailabilityError(null);
    setBookingError(null);
  };

  const handleCancelBooking = (bookingId: string) => {
    const booking = userBookings.find(b => b.id === bookingId);
    if (booking) {
      setBookingToCancel(booking);
      setShowCancelDialog(true);
    }
  };

  const confirmCancelBooking = async () => {
    if (bookingToCancel && user) {
      try {
        const fromSlot = `${bookingToCancel.date}|${bookingToCancel.time}`;
        await userMovementService.createUserMovement({
          userId: user.id,
          movementType: 'cancel',
          fromSlot,
        });
        await onCancelBooking(bookingToCancel);
        setShowCancelDialog(false);
        setBookingToCancel(null);
      } catch {
        // Parent handlers surface the error to the user.
      }
    }
  };

  const handleCloseCancelDialog = () => {
    setShowCancelDialog(false);
    setBookingToCancel(null);
  };

  const handleReservarTurnoClick = () => {
    setBookingError(null);
    setOpen(true);
  };

  const getNextDateForDay = (dayName: string) => {
    const today = new Date();
    const dayId = DAY_ID_BY_NAME[dayName as keyof typeof DAY_ID_BY_NAME];
    const dayIndex = dayId ? DAY_INDEX_BY_ID[dayId] : today.getDay();
    const nextDate = new Date(today);
    
    let daysUntil = dayIndex - today.getDay();
    
    // Si el día ya pasó esta semana, ir a la próxima semana
    if (daysUntil < 0) {
      daysUntil += 7;
    }
    // Si es hoy, verificar si aún se puede reservar (antes de las 8 PM por ejemplo)
    else if (daysUntil === 0) {
      const currentHour = today.getHours();
      // Si ya pasaron las 8 PM, ir al próximo día de esa semana
      if (currentHour >= 20) {
        daysUntil = 7;
      }
    }
    
    nextDate.setDate(today.getDate() + daysUntil);
    // Use local date parts to avoid UTC offset rolling the date forward/back
    const year = nextDate.getFullYear();
    const month = String(nextDate.getMonth() + 1).padStart(2, '0');
    const day = String(nextDate.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const getWeekStartFromDate = (dateValue: string) => {
    const bookingDate = new Date(`${dateValue}T00:00:00`);
    const startOfWeek = new Date(bookingDate);
    const dayOfWeek = bookingDate.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

    startOfWeek.setDate(bookingDate.getDate() + diffToMonday);
    startOfWeek.setHours(0, 0, 0, 0);

    return startOfWeek;
  };

  const getWeekKey = (dateValue: string) => getWeekStartFromDate(dateValue).toISOString().split('T')[0];

  return (
    <Box sx={{ pt: 3 }}>

      {/* Lista de próximos turnos como cards individuales */}
      {userBookings.length === 0 ? (
        <Paper
          elevation={0}
          sx={{
            backgroundColor: 'var(--surface-secondary)',
            borderRadius: '1rem',
            border: '0.125rem dashed var(--border-primary)',
            p: 4,
            mb: 3,
            textAlign: 'center'
          }}
        >
          <FitnessCenter sx={{ fontSize: 48, color: 'var(--text-secondary)', mb: 2 }} />
          <Typography
            variant="h6"
            sx={{ 
              color: 'var(--text-secondary)',
              mb: 1,
              fontWeight: 600
            }}
          >
            No tienes entrenamientos programados para esta semana
          </Typography>          
        </Paper>
      ) : (
        <Grid container spacing={2} sx={{ mb: 3 }}>
          {userBookings.map((booking, index) => (
            <React.Fragment key={booking.id}>
              {index > 0 && getWeekKey(userBookings[index - 1].date) !== getWeekKey(booking.date) && (
                <Grid size={12}>
                  <Box sx={{ px: { xs: 0.5, sm: 1 }, py: { xs: 0.25, sm: 0.75 } }}>
                    <Divider
                      sx={{
                        borderColor: 'var(--border-primary)',
                        opacity: 0.65,
                      }}
                    />
                  </Box>
                </Grid>
              )}
              <Grid size={12}>
                {(() => {
                const statusMeta = getBookingStatusMeta(booking.status);

                return (
              <Card
                elevation={0}
                sx={{
                  backgroundColor: 'var(--surface-secondary)',
                  border: '0.0625rem solid var(--border-primary)',
                  borderRadius: '1rem',
                  transition: 'all 0.3s ease',
                  '&:hover': {
                    borderColor: 'var(--border-accent)',
                    boxShadow: 'var(--shadow-medium)',
                    transform: 'translateY(-0.125rem)'
                  }
                }}
              >
                <CardContent sx={{ p: { xs: 1.5, sm: 3, md: 4 } }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 3 } }}>
                    <Avatar
                      sx={{ 
                        bgcolor: 'var(--accent-primary)', 
                        color: 'var(--button-text)',
                        width: { xs: 36, sm: 56, md: 64 },
                        height: { xs: 36, sm: 56, md: 64 },
                        flexShrink: 0
                      }}
                    >
                      <FitnessCenter sx={{ fontSize: { xs: 18, sm: 28, md: 32 } }} />
                    </Avatar>
                    
                    <Box sx={{ flex: 1, minWidth: 0, mr: { xs: 0, sm: 2 } }}>
                      {/* Día y Hora en la misma línea - Sin wrap */}
                      <Box sx={{ 
                        display: 'flex', 
                        alignItems: 'baseline', 
                        gap: { xs: 0.75, sm: 2 }, 
                        mb: { xs: 0.75, sm: 1.5 },
                        overflow: 'hidden'
                      }}>
                        <Typography
                          variant="h4"
                          sx={{ 
                            color: 'var(--text-primary)',
                            fontWeight: 'bold',
                            fontSize: { xs: '1.1rem', sm: '1.5rem', md: '1.75rem' },
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            flexShrink: 1,
                            minWidth: 0
                          }}
                        >
                          {booking.day}
                        </Typography>
                        <Box sx={{ 
                          display: 'flex',
                          alignItems: 'center',
                          gap: { xs: 0.25, sm: 1 },
                          color: 'var(--text-secondary)',
                          flexShrink: 0
                        }}>
                          <AccessTime sx={{ fontSize: { xs: 14, sm: 20, md: 22 } }} />
                          <Typography
                            variant="h6"
                            sx={{ 
                              color: 'var(--text-secondary)',
                              fontSize: { xs: '0.9rem', sm: '1.1rem', md: '1.25rem' },
                              fontWeight: 500,
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {booking.time}
                          </Typography>
                        </Box>
                      </Box>
                      
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.5, sm: 2 }, flexWrap: 'wrap' }}>
                        <Chip
                          label={statusMeta.label}
                          sx={{
                            bgcolor: statusMeta.backgroundColor,
                            color: 'var(--button-text)',
                            fontWeight: 600,
                            fontSize: { xs: '0.7rem', sm: '0.85rem', md: '0.9rem' },
                            height: { xs: 24, sm: 32 },
                            px: { xs: 0.75, sm: 2 }
                          }}
                        />
                        <Typography
                          variant="body1"
                          sx={{ 
                            color: 'var(--text-secondary)',
                            fontFamily: 'monospace',
                            fontSize: { xs: '0.7rem', sm: '0.9rem', md: '1rem' },
                            fontWeight: 500
                          }}
                        >
                          {formatTrainingDate(booking.date)}
                        </Typography>
                      </Box>
                    </Box>
                    
                    {booking.status !== 'cancelled' && booking.status !== 'completed' && (
                      <IconButton
                        onClick={() => handleCancelBooking(booking.id)}
                        sx={{
                          color: 'var(--status-error)',
                          width: { xs: 32, sm: 44, md: 48 },
                          height: { xs: 32, sm: 44, md: 48 },
                          p: { xs: 0.25, sm: 1 },
                          flexShrink: 0,
                          ml: { xs: 0.5, sm: 0 },
                          '&:hover': {
                            backgroundColor: 'var(--alert-error-bg)',
                            transform: 'scale(1.1)'
                          }
                        }}
                      >
                        <Cancel sx={{ fontSize: { xs: 16, sm: 22, md: 24 } }} />
                      </IconButton>
                    )}
                  </Box>
                </CardContent>
              </Card>
                );
              })()}
              </Grid>
            </React.Fragment>
          ))}
        </Grid>
      )}

      {/* Alert para errores de reserva */}
      {bookingError && (
        <Alert
          severity="error"
          onClose={() => setBookingError(null)}
          sx={{
            mb: 3,
            bgcolor: "var(--alert-error-bg)",
            border: "0.0625rem solid var(--status-error)",
            borderRadius: "var(--radius-md)",
            "& .MuiAlert-icon": { color: "var(--status-error)" },
            "& .MuiAlert-message": { color: "var(--message-overlay)" },
          }}
        >
          {bookingError}
        </Alert>
      )}

      {/* Botón principal de reserva */}
      <Button
        fullWidth
        variant="contained"
        size="large"
        onClick={handleReservarTurnoClick}
        startIcon={<CalendarToday />}
        sx={{
          bgcolor: 'var(--accent-primary)',
          color: 'var(--button-text)',
          borderRadius: 'var(--radius-md)',
          py: 2,
          fontWeight: 'bold',
          fontSize: '1.1rem',
          textTransform: 'none',
          mb: 3,
          '&:hover': {
            bgcolor: 'var(--accent-secondary)',
            color: 'var(--button-text)',
            transform: 'translateY(-0.0625rem)',
            boxShadow: 'var(--shadow-medium)'
          },
          transition: 'all 0.2s ease'
        }}
      >
        Reservar Turno
      </Button>

      {/* Modal de reserva */}
      <Dialog
        open={open}
        onClose={handleCloseDialog}
        fullScreen={isMobile}
        maxWidth="lg"
        fullWidth
        PaperProps={{
          sx: {
            backgroundColor: 'var(--surface-primary)',
            border: '1px solid var(--border-primary)',
            borderRadius: isMobile ? 0 : 'var(--radius-xl)',
            boxShadow: 'var(--shadow-strong)',
            transition: 'var(--transition-theme)',
            height: isMobile ? '100dvh' : '90vh',
            maxHeight: isMobile ? '100dvh' : '90vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          },
        }}
      >
        <DialogTitle sx={{ p: 0 }}>
          <BookingHeader onClose={handleCloseDialog} />
        </DialogTitle>

        <DialogContent sx={{ 
          p: { xs: 1.5, sm: 3, md: 4 },
          overflowY: 'auto',
          flex: 1,
          minHeight: 0,
        }}>
          <BookingStepper activeStep={activeStep} steps={steps} />
          <BookingStepContent
            activeStep={activeStep}
            bookingData={bookingData}
            onDaySelect={handleDaySelect}
            onTimeSlotSelect={handleTimeSlotSelect}
            getNextDateForDay={getNextDateForDay}
            availableDays={availableDays}
            availableTimeSlots={availableTimeSlots}
            bookedSlotKeys={bookedSlotKeys}
            isLoadingAvailability={isLoadingAvailability}
            availabilityError={availabilityError}
          />
        </DialogContent>

        <DialogActions sx={{ p: 0 }}>
          <BookingActions
            activeStep={activeStep}
            stepsLength={steps.length}
            onBack={handleBack}
            onConfirm={handleConfirmBooking}
          />
        </DialogActions>
      </Dialog>

      {/* Dialog de confirmación para cancelar entrenamiento */}
      <TrainingCancellationDialog
        open={showCancelDialog}
        onClose={handleCloseCancelDialog}
        onConfirm={confirmCancelBooking}
        trainingDetails={bookingToCancel ? {
          day: bookingToCancel.day,
          time: bookingToCancel.time,
          date: bookingToCancel.date
        } : null}
      />
    </Box>
  );
}

export default React.memo(BookingSystem);
