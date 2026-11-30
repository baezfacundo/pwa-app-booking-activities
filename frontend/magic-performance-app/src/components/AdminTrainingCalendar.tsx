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
import type { AdminException } from '../interfaces/AdminInterfaces';
import type { WeeklySlotsResponse } from '../interfaces/BookingInterfaces';
import { isSameDay, startOfDay } from 'date-fns';
import { AdminDayInfoDialog } from './ConfirmationDialog';
import { STATUS_COLORS } from '../helpers/constants';
import { formatDateAsLocalIso } from '../helpers/dayUtils';
import type { AdminDayDetails } from '../interfaces/AdminInterfaces';

// Maps JavaScript's Date.getDay() (0 = Sunday) to the day-ID keys used in availableSlots
const JS_DAY_TO_ID: Record<number, string> = {
  0: 'sunday',
  1: 'monday',
  2: 'tuesday',
  3: 'wednesday',
  4: 'thursday',
  5: 'friday',
  6: 'saturday',
};

interface AdminTrainingCalendarProps {
  weeklySlots: WeeklySlotsResponse | null;
  exceptions: AdminException[];
  currentMonth: string;
  onMonthChange?: (month: string) => void;
}

const parseSlotDateTime = (date: Date, timeSlot: string): Date | null => {
  const [hourString, minuteString] = timeSlot.split(':');
  const hour = Number(hourString);
  const minute = Number(minuteString);

  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }

  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    hour,
    minute,
    0,
    0,
  );
};

function AdminTrainingCalendar({
  weeklySlots,
  exceptions,
  currentMonth,
  onMonthChange,
}: AdminTrainingCalendarProps) {
  const [selectedDay, setSelectedDay] = useState<AdminDayDetails | null>(null);
  const today = startOfDay(new Date());

  // Build per-date maps for exceptions in the current month for O(1) lookup
  const cancelExceptionsByDate = useMemo(() => {
    const map: Record<string, AdminException> = {};
    exceptions
      .filter((e) => e.exceptionType === 'cancel' && e.date.startsWith(currentMonth))
      .forEach((e) => { map[e.date] = e; });
    return map;
  }, [exceptions, currentMonth]);

  const extraExceptionsByDate = useMemo(() => {
    const map: Record<string, AdminException> = {};
    exceptions
      .filter((e) => e.exceptionType === 'extra' && e.date.startsWith(currentMonth))
      .forEach((e) => { map[e.date] = e; });
    return map;
  }, [exceptions, currentMonth]);

  // Custom day renderer – mirrors the style of TrainingCalendar's CustomDay
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const CustomDay = useCallback((props: any) => {
    const { day, outsideCurrentMonth } = props;

    if (outsideCurrentMonth) {
      return <PickersDay {...props} />;
    }
    let dateObj: Date;
    if (day instanceof Date) {
      dateObj = day;
    } else {
      dateObj = new Date(day as unknown as string);
    }

    if (isNaN(dateObj.getTime())) {
      return <PickersDay {...props} />;
    }

    const dateStr = formatDateAsLocalIso(dateObj);
    const dayId = JS_DAY_TO_ID[dateObj.getDay()];
    const isToday = isSameDay(dateObj, today);
    const isPastDate = dateObj < today;

    // Regular training day: the day-of-week has at least one configured slot
    const regularSlots = (dayId && weeklySlots?.availableSlots[dayId]) ?? [];
    const isRegularTrainingDay = regularSlots.length > 0;

    const cancelException = cancelExceptionsByDate[dateStr] ?? null;
    const extraException = extraExceptionsByDate[dateStr] ?? null;
    const extraSlots = extraException?.timeSlots ?? [];
    const allSlots = [...regularSlots, ...extraSlots];
    const hasAnySlots = allSlots.length > 0;
    const hasUpcomingSlotToday = isToday
      && hasAnySlots
      && allSlots.some((slot) => {
        const slotDate = parseSlotDateTime(dateObj, slot);
        // Keep malformed slots as upcoming to avoid false "completed" status.
        if (!slotDate) {
          return true;
        }
        return slotDate > new Date();
      });
    const isPast = isPastDate || (isToday && hasAnySlots && !hasUpcomingSlotToday);
    const hasEvent = isRegularTrainingDay || cancelException !== null || extraException !== null;

    // Determine background color following the same convention as TrainingCalendar
    let bgStyle = 'transparent';
    let color = 'var(--text-primary)';
    let border = 'none';

    // if (cancelException !== null && (isRegularTrainingDay || extraException !== null)) {
    //   // Day is both cancelled AND has regular/extra activity → split gradient
    //   const rightColor = isPast ? STATUS_COLORS.completed : STATUS_COLORS.upcoming;
    //   bgStyle = `linear-gradient(90deg, ${STATUS_COLORS.cancelled} 50%, ${rightColor} 50%)`;
    //   color = 'white';
    // } else 
    
    if (cancelException !== null) {
      bgStyle = STATUS_COLORS.cancelled;
      color = 'white';
    } else if (isRegularTrainingDay || extraException !== null) {
      bgStyle = isPast ? STATUS_COLORS.completed : STATUS_COLORS.upcoming;
      color = 'white';
    } else if (isToday) {
      border = '2px solid var(--accent-primary)';
      color = 'var(--accent-primary)';
    }

    const handleClick = () => {
      if (hasEvent) {
        setSelectedDay({
          date: dateStr,
          regularSlots: [...regularSlots].sort(),
          cancelException,
          extraException,
          isPast,
        });
      }
    };

    const handleKeyDown = (event: React.KeyboardEvent) => {
      if (hasEvent && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        handleClick();
      }
    };

    return (
      <PickersDay
        {...props}
        sx={{
          fontSize: { xs: '0.8rem', sm: '0.9rem', lg: '0.82rem' },
          lineHeight: 1,
          fontWeight: isToday || hasEvent ? 'bold' : 'normal',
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
            background: hasEvent ? bgStyle : 'var(--surface-hover)',
            opacity: hasEvent ? 0.85 : 1,
            transform: hasEvent ? 'scale(1.05)' : 'none',
          },
          '&.Mui-selected': {
            background: bgStyle !== 'transparent' ? bgStyle : 'var(--accent-primary)',
          },
          transition: 'all 0.2s ease',
        }}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
      />
    );
  }, [cancelExceptionsByDate, extraExceptionsByDate, weeklySlots, today]);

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
    const exceptionsKey = exceptions
      .filter((e) => e.date.startsWith(currentMonth))
      .map((e) => {
        const timeSlotsKey = Array.isArray(e.timeSlots)
          ? [...e.timeSlots].sort().join(',')
          : '';
        const reasonKey = e.reason ?? '';
        return `${e.id}:${e.date}:${e.exceptionType}:${timeSlotsKey}:${reasonKey}`;
      })
      .sort()
      .join('|');
    const slotsKey = weeklySlots
      ? Object.entries(weeklySlots.availableSlots)
        .sort(([dayA], [dayB]) => dayA.localeCompare(dayB))
        .map(([day, slots]) => {
          const slotValue = Array.isArray(slots)
            ? [...slots].sort().join(',')
            : JSON.stringify(slots);
          return `${day}:${slotValue}`;
        })
        .join('|')
      : '';
    return `${currentMonth}-${exceptionsKey}-${slotsKey}`;
  }, [currentMonth, exceptions, weeklySlots]);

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
          {[
            { color: 'var(--accent-bg)', border: '2px solid var(--accent-primary)', label: 'Hoy' },
            { color: STATUS_COLORS.upcoming, label: 'Próximos' },
            { color: STATUS_COLORS.completed, label: 'Completados' },
            { color: STATUS_COLORS.cancelled, label: 'Cancelados' },
          ].map(({ color, border, label }) => (
            <Box key={label} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box
                sx={{
                  width: { xs: 16, sm: 18 },
                  height: { xs: 16, sm: 18 },
                  backgroundColor: color,
                  border: border ?? 'none',
                  borderRadius: '50%',
                }}
              />
              <Typography
                variant="body2"
                sx={{ color: 'var(--text-secondary)', fontSize: { xs: '0.75rem', sm: '0.875rem' } }}
              >
                {label}
              </Typography>
            </Box>
          ))}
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
          Toca un día marcado para ver los horarios y estados
        </Typography>
      </Paper>

      {/* Admin day info dialog (read-only, no action buttons) */}
      <AdminDayInfoDialog
        open={selectedDay !== null}
        onClose={() => setSelectedDay(null)}
        dayDetails={selectedDay}
      />
    </Box>
  );
}

export default React.memo(AdminTrainingCalendar);
