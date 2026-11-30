import { useEffect, useState, useCallback } from 'react';
import { Box, CircularProgress } from '@mui/material';
import { DirectionsRun } from '@mui/icons-material';
import PageHeroHeader, { PageHeroIcon } from '../components/PageHeroHeader';
import TrainingCalendar from '../components/TrainingCalendar';
import AdminTrainingCalendar from '../components/AdminTrainingCalendar';
import AppPageScaffold from '../components/AppPageScaffold';
import type { UserBooking } from '../interfaces/BookingInterfaces';
import type { AdminException } from '../interfaces/AdminInterfaces';
import type { WeeklySlotsResponse } from '../interfaces/BookingInterfaces';
import { useAuth } from '../context/AuthContext';
import { useToastNotification } from '../hooks/useToastNotification';
import { userMovementService } from '../services/userMovementService';
import { userBookingsService } from '../services/userBookingsService';
import { weeklySlotsService } from '../services/weeklySlotsService';
import { specialDatesService } from '../services/specialDatesService';

function getCurrentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function ActivityPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  // Regular user state
  const [userBookings, setUserBookings] = useState<UserBooking[]>([]);
  const [isLoadingBookings, setIsLoadingBookings] = useState(true);

  // Admin state
  const [weeklySlots, setWeeklySlots] = useState<WeeklySlotsResponse | null>(null);
  const [exceptions, setExceptions] = useState<AdminException[]>([]);
  const [isLoadingAdminData, setIsLoadingAdminData] = useState(true);

  const [currentMonth, setCurrentMonth] = useState(getCurrentMonth);
  const { toast, showError, showSuccess, hideToast } = useToastNotification();

  // Load regular user bookings (non-admin only, refreshes on month change)
  useEffect(() => {
    if (!user || isAdmin) {
      setIsLoadingBookings(false);
      return;
    }

    let cancelled = false;

    const loadBookings = async () => {
      setIsLoadingBookings(true);

      try {
        const bookings = await userBookingsService.getUserBookingsByMonth(currentMonth);

        if (!cancelled) {
          setUserBookings(bookings);
        }
      } catch (error) {
        console.error('Failed to load bookings:', error);
        if (!cancelled) {
          showError('No se pudieron cargar los entrenamientos.');
          setUserBookings([]);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingBookings(false);
        }
      }
    };

    void loadBookings();

    return () => {
      cancelled = true;
    };
  }, [user, isAdmin, currentMonth, showError]);

  // Load admin data (weekly slots + all exceptions) once per session
  useEffect(() => {
    if (!user || !isAdmin) {
      setIsLoadingAdminData(false);
      return;
    }

    let cancelled = false;

    const loadAdminData = async () => {
      setIsLoadingAdminData(true);

      try {
        const [slots, allExceptions] = await Promise.all([
          weeklySlotsService.getWeeklySlots(),
          specialDatesService.getExceptions(),
        ]);

        if (!cancelled) {
          setWeeklySlots(slots);
          setExceptions(allExceptions);
        }
      } catch (error) {
        console.error('Failed to load admin calendar data:', error);
        if (!cancelled) {
          showError('No se pudieron cargar los datos del calendario.');
        }
      } finally {
        if (!cancelled) {
          setIsLoadingAdminData(false);
        }
      }
    };

    void loadAdminData();

    return () => {
      cancelled = true;
    };
  }, [user, isAdmin, showError]);

  const handleMonthChange = useCallback((month: string) => {
    setCurrentMonth(month);
  }, []);

  const handleCancelBooking = async (booking: UserBooking) => {
    if (!user) {
      const error = new Error('No se pudo identificar al usuario para cancelar el entrenamiento.');
      showError(error.message);
      throw error;
    }

    try {
      await userMovementService.createUserMovement({
        userId: user.id,
        movementType: 'cancel',
        fromSlot: `${booking.date}|${booking.time}`,
      });

      const bookings = await userBookingsService.getUserBookingsByMonth(currentMonth);
      setUserBookings(bookings);
      showSuccess('Entrenamiento cancelado correctamente.');
    } catch (error) {
      console.error('Failed to cancel booking:', error);
      showError('No se pudo cancelar el entrenamiento. Intenta nuevamente.');
      throw error;
    }
  };

  return (
    <AppPageScaffold
      cardSx={{ padding: { xs: 2.5, sm: 3, lg: 2.5 } }}
      toast={toast}
      onToastClose={hideToast}
    >
        {/* Training Calendar Section */}
          <PageHeroHeader
            sx={{ mb: { xs: 4, lg: 3 } }}
            hero={(
              <PageHeroIcon
                sx={{
                  bgcolor: 'var(--icon-container-bg)',
                  border: '2px solid var(--icon-container-border)',
                  boxShadow: 'var(--icon-container-shadow)',
                }}
              >
                <DirectionsRun sx={{ fontSize: { xs: 32, sm: 36, lg: 34 }, color: 'var(--icon-accent)' }} />
              </PageHeroIcon>
            )}
            title="Actividades"
            subtitle="Visualiza y gestiona tus entrenamientos programados"
          />

          {isAdmin ? (
            isLoadingAdminData ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                <CircularProgress sx={{ color: 'var(--accent-primary)' }} />
              </Box>
            ) : (
              <AdminTrainingCalendar
                weeklySlots={weeklySlots}
                exceptions={exceptions}
                currentMonth={currentMonth}
                onMonthChange={handleMonthChange}
              />
            )
          ) : (
            isLoadingBookings ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                <CircularProgress sx={{ color: 'var(--accent-primary)' }} />
              </Box>
            ) : (
              <TrainingCalendar
                userBookings={userBookings}
                currentMonth={currentMonth}
                onCancelBooking={handleCancelBooking}
                onMonthChange={handleMonthChange}
              />
            )
          )}
    </AppPageScaffold>
  );
}

export default ActivityPage;