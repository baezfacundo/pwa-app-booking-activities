import React, { useState, useCallback, useMemo } from 'react';
import { DateCalendar } from '@mui/x-date-pickers/DateCalendar';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { es } from 'date-fns/locale';
import { PickersDay } from '@mui/x-date-pickers/PickersDay';
import {
  Box,
  Paper,
  Typography,
} from '@mui/material';
import type { UserBooking } from '../interfaces/BookingInterfaces';
import { isSameDay, startOfDay } from 'date-fns';
import { TrainingCancellationDialog, TrainingInfoDialog } from './ConfirmationDialog';
import { STATUS_COLORS } from '../helpers/constants';
import { parseLocalIsoDate } from '../helpers/dayUtils';

interface TrainingCalendarProps {
  userBookings: UserBooking[];
  currentMonth: string;
  onCancelBooking: (booking: UserBooking) => Promise<void>;
  onMonthChange?: (month: string) => void;
}

function TrainingCalendar({ userBookings, currentMonth, onCancelBooking, onMonthChange }: TrainingCalendarProps) {
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [bookingToCancel, setBookingToCancel] = useState<UserBooking | null>(null);
  const [showInfoDialog, setShowInfoDialog] = useState(false);
  const [bookingToView, setBookingToView] = useState<UserBooking | null>(null);

  // Get today's date
  const today = startOfDay(new Date());

  // Function to check if a date has training sessions
  const getBookingsForDate = useCallback((date: Date) => {
    return userBookings.filter((booking) => {
      const parsedBookingDate = parseLocalIsoDate(booking.date);

      if (!parsedBookingDate) {
        return false;
      }

      const bookingDate = startOfDay(parsedBookingDate);
      return isSameDay(bookingDate, date);
    });
  }, [userBookings]);

  // Custom day renderer to highlight training days with status colors
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const CustomDay = useCallback((props: any) => {
    const { day } = props;
    
    // Convert day to Date if it's not already
    let dateObj: Date;
    if (day instanceof Date) {
      dateObj = day;
    } else {
      dateObj = new Date(day as unknown as string);
    }

    // Validate date
    if (isNaN(dateObj.getTime())) {
      return <PickersDay {...props} />;
    }

    const bookings = getBookingsForDate(dateObj);
    const isToday = isSameDay(dateObj, today);
    const hasTraining = bookings.length > 0;

    // Pick the primary booking for dialog interactions:
    // prefer a confirmed one (so the cancel dialog is triggered), else fall back to the first.
    const confirmedBooking = bookings.find((b) => b.status === 'confirmed');
    const primaryBooking = confirmedBooking ?? bookings[0];

    // Determine background: split gradient for mixed-status days, solid otherwise
    let bgStyle: string = 'transparent';
    let color = 'var(--text-primary)';
    let border = 'none';
    let isGradient = false;

    if (bookings.length > 1) {
      const statuses = new Set(bookings.map((b) => b.status));
      const hasCancelled = statuses.has('cancelled');
      const hasConfirmed = statuses.has('confirmed');
      const hasCompleted = statuses.has('completed');

      if (hasCancelled && (hasConfirmed || hasCompleted)) {
        const rightColor = hasConfirmed ? STATUS_COLORS.upcoming : STATUS_COLORS.completed;
        bgStyle = `linear-gradient(90deg, ${STATUS_COLORS.cancelled} 50%, ${rightColor} 50%)`;
        isGradient = true;
        color = 'white';
      }
    }

    if (!isGradient) {
      if (primaryBooking) {
        if (primaryBooking.status === 'completed') {
          bgStyle = STATUS_COLORS.completed;
          color = 'white';
        } else if (primaryBooking.status === 'cancelled') {
          bgStyle = STATUS_COLORS.cancelled;
          color = 'white';
        } else {
          bgStyle = STATUS_COLORS.upcoming;
          color = 'white';
        }
      } else if (isToday) {
        border = '2px solid var(--accent-primary)';
        color = 'var(--accent-primary)';
      }
    }

    const handleClick = () => {
      if (primaryBooking) {
        if (primaryBooking.status === 'confirmed' || primaryBooking.status === 'pending') {
          setBookingToCancel(primaryBooking);
          setShowCancelDialog(true);
        } else if (primaryBooking.status === 'completed' || primaryBooking.status === 'cancelled') {
          setBookingToView(primaryBooking);
          setShowInfoDialog(true);
        }
      }
    };

    const handleKeyDown = (event: React.KeyboardEvent) => {
      if (primaryBooking && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        if (primaryBooking.status === 'confirmed' || primaryBooking.status === 'pending') {
          setBookingToCancel(primaryBooking);
          setShowCancelDialog(true);
        } else if (primaryBooking.status === 'completed' || primaryBooking.status === 'cancelled') {
          setBookingToView(primaryBooking);
          setShowInfoDialog(true);
        }
      }
    };

    return (
      <PickersDay
        {...props}
        sx={{
          // Base styles
          fontSize: { xs: '0.8rem', sm: '0.9rem', lg: '0.82rem' },
          lineHeight: 1,
          fontWeight: isToday || hasTraining ? 'bold' : 'normal',
          width: '30px !important',
          height: '30px !important',
          minWidth: '30px !important',
          maxWidth: '30px !important',
          minHeight: '30px !important',
          maxHeight: '30px !important',
          aspectRatio: '1 / 1',
          flexShrink: 0,
          flexGrow: 0,
          alignSelf: 'center',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 0,
          margin: 0,
          borderRadius: '50%',
          background: bgStyle,
          color: color,
          border: border,
          
          '&:hover': {
            background: hasTraining ? bgStyle : 'var(--surface-hover)',
            opacity: hasTraining ? 0.85 : 1,
            transform: hasTraining ? 'scale(1.05)' : 'none',
          },
          '&.Mui-selected': {
            background: bgStyle !== 'transparent' ? bgStyle : 'var(--accent-primary)',
          },
          
          // Transition
          transition: 'all 0.2s ease',
        }}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
      />
    );
  }, [getBookingsForDate, today]);

  const handleCloseCancelDialog = () => {
    setShowCancelDialog(false);
    setBookingToCancel(null);
  };

  const handleCloseInfoDialog = () => {
    setShowInfoDialog(false);
    setBookingToView(null);
  };

  const confirmCancelBooking = async () => {
    if (bookingToCancel) {
      try {
        await onCancelBooking(bookingToCancel);
        setShowCancelDialog(false);
        setBookingToCancel(null);
      } catch {
        // Parent handlers surface the error to the user.
      }
    }
  };

  const referenceDate = useMemo(() => {
    const [yearString, monthString] = currentMonth.split('-');
    const year = Number(yearString);
    const month = Number(monthString);

    if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
      return startOfDay(new Date());
    }

    return new Date(year, month - 1, 1);
  }, [currentMonth]);

  const calendarRenderKey = useMemo(() => {
    const bookingFingerprint = userBookings
      .map((booking) => `${booking.id}:${booking.date}:${booking.status}`)
      .sort()
      .join('|');

    return `${currentMonth}-${bookingFingerprint}`;
  }, [currentMonth, userBookings]);

  return (
    <Box sx={{ mt: { xs: 3, lg: 2 } }}>
      <Paper
        elevation={0}
        sx={{
          backgroundColor: 'var(--surface-secondary)',
          borderRadius: 'var(--radius-lg)',
          border: '0.0625rem solid var(--border-primary)',
          p: { xs: 2, sm: 3, lg: 2.25 },
          boxShadow: 'var(--shadow-soft)',
          transition: 'var(--transition-theme)',
        }}
      >
        <Typography
          variant="h6"
          sx={{
            color: 'var(--text-primary)',
            fontWeight: 'bold',
            mb: { xs: 2, lg: 1.5 },
            textAlign: 'center',
            fontSize: { xs: '1.05rem', sm: '1.2rem', lg: '1.1rem' },
          }}
        >
          Calendario de Entrenamientos
        </Typography>

        {/* Legend */}
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'center',
            gap: { xs: 2, sm: 3 },
            mb: { xs: 2, lg: 1.5 },
            flexWrap: 'wrap',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
            }}
          >
            <Box
              sx={{
                width: { xs: 16, sm: 18 },
                height: { xs: 16, sm: 18 },
                backgroundColor: 'var(--accent-bg)',
                border: '2px solid var(--accent-primary)',
                borderRadius: '50%',
              }}
            />
            <Typography
              variant="body2"
              sx={{
                color: 'var(--text-secondary)',
                fontSize: { xs: '0.75rem', sm: '0.875rem' },
              }}
            >
              Hoy
            </Typography>
          </Box>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
            }}
          >
            <Box
              sx={{
                width: { xs: 16, sm: 18 },
                height: { xs: 16, sm: 18 },
                backgroundColor: STATUS_COLORS.upcoming,
                borderRadius: '50%',
              }}
            />
            <Typography
              variant="body2"
              sx={{
                color: 'var(--text-secondary)',
                fontSize: { xs: '0.75rem', sm: '0.875rem' },
              }}
            >
              Próximos
            </Typography>
          </Box>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
            }}
          >
            <Box
              sx={{
                width: { xs: 16, sm: 18 },
                height: { xs: 16, sm: 18 },
                backgroundColor: STATUS_COLORS.completed,
                borderRadius: '50%',
              }}
            />
            <Typography
              variant="body2"
              sx={{
                color: 'var(--text-secondary)',
                fontSize: { xs: '0.75rem', sm: '0.875rem' },
              }}
            >
              Completados
            </Typography>
          </Box>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
            }}
          >
            <Box
              sx={{
                width: { xs: 16, sm: 18 },
                height: { xs: 16, sm: 18 },
                backgroundColor: STATUS_COLORS.cancelled,
                borderRadius: '50%',
              }}
            />
            <Typography
              variant="body2"
              sx={{
                color: 'var(--text-secondary)',
                fontSize: { xs: '0.75rem', sm: '0.875rem' },
              }}
            >
              Cancelados
            </Typography>
          </Box>
        </Box>

        {/* Calendar */}
        <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={es}>
          <DateCalendar
            key={calendarRenderKey}
            value={null}
            referenceDate={referenceDate}
            onMonthChange={(date: Date) => {
              if (onMonthChange) {
                const year = date.getFullYear();
                const month = String(date.getMonth() + 1).padStart(2, '0');
                onMonthChange(`${year}-${month}`);
              }
            }}
            slots={{
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              day: CustomDay as any,
            }}
            sx={{
              width: '100%',
              maxWidth: { xs: '100%', lg: '30rem' },
              mx: 'auto',
              height: 'auto',
              '& .MuiDayCalendar-monthContainer': {
                rowGap: { xs: 0, lg: '0.0625rem' },
              },
              '& .MuiPickersCalendarHeader-root': {
                color: 'var(--text-primary)',
                paddingLeft: { xs: 1, sm: 2, lg: 0.5 },
                paddingRight: { xs: 1, sm: 2, lg: 0.5 },
                mb: { xs: 0.5, lg: 0.25 },
              },
              '& .MuiPickersCalendarHeader-label': {
                color: 'var(--text-primary)',
                fontWeight: 'bold',
                fontSize: { xs: '0.9rem', sm: '1rem', lg: '0.88rem' },
              },
              '& .MuiDayCalendar-header': {
                justifyContent: 'space-around',
                alignItems: 'center',
              },
              '& .MuiDayCalendar-weekDayLabel': {
                color: 'var(--text-secondary)',
                fontWeight: 600,
                fontSize: { xs: '0.75rem', sm: '0.875rem', lg: '0.76rem' },
                width: 30,
                height: 30,
                margin: 0,
              },
              '& .MuiPickersDay-root': {
                color: 'var(--text-primary)',
                fontSize: { xs: '0.8rem', sm: '0.9rem', lg: '0.8rem' },
                lineHeight: 1,
                width: '30px !important',
                height: '30px !important',
                minWidth: '30px !important',
                maxWidth: '30px !important',
                minHeight: '30px !important',
                maxHeight: '30px !important',
                aspectRatio: '1 / 1',
                flexShrink: 0,
                flexGrow: 0,
                alignSelf: 'center',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
                margin: 0,
                borderRadius: '50%',
                '&.Mui-selected': {
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--button-text)',
                },
                '&:hover': {
                  backgroundColor: 'var(--surface-hover)',
                },
              },
              '& .MuiPickersDay-dayWithMargin': {
                width: '30px !important',
                height: '30px !important',
                minWidth: '30px !important',
                maxWidth: '30px !important',
                minHeight: '30px !important',
                maxHeight: '30px !important',
                margin: 0.3,
              },
              '& .MuiDayCalendar-weekContainer': {
                justifyContent: 'space-around',
                alignItems: 'center',
                margin: 0,
              },
              '& .MuiPickersDay-root.Mui-disabled': {
                color: 'var(--disabled-text)',
              },
              '& .MuiPickersArrowSwitcher-button': {
                color: 'var(--text-primary)',
                padding: { lg: '0.25rem' },
              },
              '& .MuiPickersArrowSwitcher-spacer': {
                width: { lg: '0.25rem' },
              },
            }}
          />
        </LocalizationProvider>

        {/* Instructions */}
        <Typography
          variant="body2"
          sx={{
            color: 'var(--text-secondary)',
            textAlign: 'center',
            mt: 0,
            fontStyle: 'italic',
            fontSize: { xs: '0.75rem', sm: '0.875rem' },
          }}
        >
          Toca un día con entrenamiento (azul, verde o rojo) para ver más información
        </Typography>
      </Paper>

      {/* Cancel confirmation dialog */}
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

      {/* Training info dialog for completed/cancelled */}
      <TrainingInfoDialog
        open={showInfoDialog}
        onClose={handleCloseInfoDialog}
        trainingDetails={bookingToView ? {
          day: bookingToView.day,
          time: bookingToView.time,
          date: bookingToView.date,
          status: bookingToView.status as 'completed' | 'cancelled'
        } : null}
      />
    </Box>
  );
}

export default React.memo(TrainingCalendar);
