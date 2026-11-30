import { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  CircularProgress,
} from '@mui/material';
import BookingSystem from '../components/BookingSystem';
import AppLogo from '../components/AppLogo';
import PageHeroHeader from '../components/PageHeroHeader';
import AppPageScaffold from '../components/AppPageScaffold';
import { useToastNotification } from '../hooks/useToastNotification';
import type { UserBooking } from '../interfaces/BookingInterfaces';
import { bookingService } from '../services/bookingService';

function HomePage() {
  const [userBookings, setUserBookings] = useState<UserBooking[]>([]);
  const [isLoadingBookings, setIsLoadingBookings] = useState(true);
  const { toast, showError, showSuccess, hideToast } = useToastNotification();

  useEffect(() => {
    let isMounted = true;

    const loadUpcomingBookings = async () => {
      setIsLoadingBookings(true);

      try {
        const bookings = await bookingService.getUpcomingBookings();

        if (!isMounted) {
          return;
        }

        setUserBookings(bookings);
      } catch (error) {
        console.error('Failed to load upcoming bookings:', error);

        if (!isMounted) {
          return;
        }

        setUserBookings([]);
        showError('No pudimos cargar tus próximos entrenamientos.');
      } finally {
        if (isMounted) {
          setIsLoadingBookings(false);
        }
      }
    };

    void loadUpcomingBookings();

    return () => {
      isMounted = false;
    };
  }, [showError]);

  const handleCancelBooking = async () => {
    try {
      const refreshedBookings = await bookingService.getUpcomingBookings();
      setUserBookings(refreshedBookings);
      showSuccess('Entrenamiento cancelado correctamente.');
    } catch (error) {
      console.error('Failed to cancel booking:', error);
      showError('No se pudo cancelar el entrenamiento. Intenta nuevamente.');
      throw error;
    }
  };

  const handleAddBooking = (newBooking: UserBooking) => {
    setUserBookings((currentBookings) =>
      [...currentBookings, newBooking].sort((a, b) => a.date.localeCompare(b.date))
    );
  };

  return (
    <AppPageScaffold
      cardSx={{ padding: 3 }}
      toast={toast}
      onToastClose={hideToast}
    >
          <PageHeroHeader
            showAccentDivider={true}
            hero={<AppLogo size="large" showImage={false} showText={true} />}
          />

          <Box className="mt-8" sx={{ mt: { xs: 4, lg: 2.5 } }}>
            <Typography
              variant="h5"
              className="font-bold mb-6"
              sx={{
                fontWeight: 600,
                color: 'var(--text-primary)',
                textAlign: 'center',
              }}
            >
              Tus próximos entrenamientos
            </Typography>

            {isLoadingBookings ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                <CircularProgress sx={{ color: 'var(--accent-primary)' }} />
              </Box>
            ) : (
              <BookingSystem
                userBookings={userBookings}
                onCancelBooking={handleCancelBooking}
                onAddBooking={handleAddBooking}
                onBookingError={showError}
              />
            )}
          </Box>
    </AppPageScaffold>
  );
}

export default HomePage;
