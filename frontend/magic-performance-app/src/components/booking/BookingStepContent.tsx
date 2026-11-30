import React from 'react';
import { Box, Typography, Card, CardContent, Grid, Paper, Avatar, AvatarGroup, CircularProgress, Chip } from '@mui/material';
import { CalendarToday, AccessTime, CheckCircle } from '@mui/icons-material';
import type { TimeSlot, BookingData } from '../../interfaces/BookingInterfaces';

interface BookingStepContentProps {
  activeStep: number;
  bookingData: BookingData;
  onDaySelect: (day: string) => void;
  onTimeSlotSelect: (timeSlot: TimeSlot) => void;
  getNextDateForDay: (dayName: string) => string;
  availableDays: string[];
  availableTimeSlots: TimeSlot[];
  bookedSlotKeys: ReadonlySet<string>;
  isLoadingAvailability: boolean;
  availabilityError: string | null;
}

export const BookingStepContent: React.FC<BookingStepContentProps> = ({
  activeStep,
  bookingData,
  onDaySelect,
  onTimeSlotSelect,
  getNextDateForDay,
  availableDays,
  availableTimeSlots,
  bookedSlotKeys,
  isLoadingAvailability,
  availabilityError,
}) => {
  if (isLoadingAvailability) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress sx={{ color: 'var(--accent-primary)' }} />
      </Box>
    );
  }

  if (availabilityError) {
    return (
      <Paper
        sx={{
          backgroundColor: 'var(--alert-error-bg)',
          border: '0.0625rem solid var(--alert-error-border)',
          borderRadius: 'var(--radius-md)',
          p: 3,
          textAlign: 'center',
        }}
      >
        <Typography sx={{ color: 'var(--status-error)', fontWeight: 600 }}>
          {availabilityError}
        </Typography>
      </Paper>
    );
  }

  if (activeStep === 0) {
    return (
      <Box>
        <Typography 
          variant="h5" 
          sx={{
            color: 'var(--text-primary)',
            mb: 4,
            fontWeight: 'bold',
            fontSize: { xs: '1.25rem', sm: '1.5rem' },
            textAlign: 'center'
          }}
        >
          Selecciona el día de entrenamiento
        </Typography>
        {availableDays.length === 0 ? (
          <Paper
            sx={{
              backgroundColor: 'var(--surface-secondary)',
              border: '0.125rem dashed var(--border-primary)',
              borderRadius: 'var(--radius-lg)',
              p: 4,
              textAlign: 'center',
            }}
          >
            <Typography sx={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
              No hay días disponibles para reservar en este momento.
            </Typography>
          </Paper>
        ) : (
        <Grid container spacing={3}>
          {[...availableDays].sort((a, b) => getNextDateForDay(a).localeCompare(getNextDateForDay(b))).map((day) => (
            <Grid size={6} key={day}>
              <Card
                onClick={() => onDaySelect(day)}
                sx={{
                  backgroundColor: 'var(--accent-bg)',
                  borderColor: 'var(--accent-primary)',
                  border: '0.125rem solid',
                  borderRadius: 'var(--radius-lg)',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease',
                  '&:hover': {
                    backgroundColor: 'var(--accent-primary)',
                    borderColor: 'var(--accent-primary)',
                    transform: 'translateY(-0.125rem)',
                    boxShadow: 'var(--shadow-medium)',
                    '& .day-icon, & .day-name, & .day-date': {
                      color: '#ffffff',
                    },
                  }
                }}
              >
                <CardContent className="text-center py-6">
                  <CalendarToday
                    className="day-icon"
                    sx={{
                      fontSize: 48,
                      color: 'var(--accent-primary)',
                      mb: 2
                    }}
                  />
                  <Typography
                    variant="h4"
                    className="day-name"
                    sx={{
                      color: 'var(--text-primary)',
                      fontWeight: 'bold',
                      fontSize: { xs: '1.25rem', sm: '1.5rem' }
                    }}
                  >
                    {day}
                  </Typography>
                  <Typography
                    variant="caption"
                    className="day-date"
                    sx={{
                      color: 'var(--text-secondary)',
                      fontSize: { xs: '0.75rem', sm: '0.8rem' },
                      fontWeight: 500,
                      mt: 0.5,
                      display: 'block',
                      letterSpacing: '0.02em',
                    }}
                  >
                    {new Date(`${getNextDateForDay(day)}T00:00:00`).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
        )}
      </Box>
    );
  }

  if (activeStep === 1) {
    return (
      <Box>
        <Typography 
          variant="h5" 
          sx={{
            color: 'var(--text-primary)',
            mb: 4,
            fontWeight: 'bold',
            fontSize: { xs: '1.25rem', sm: '1.5rem' },
            textAlign: 'center'
          }}
        >
          Horarios disponibles para {bookingData.day}
        </Typography>
        {availableTimeSlots.length === 0 ? (
          <Paper
            sx={{
              backgroundColor: 'var(--surface-secondary)',
              border: '0.125rem dashed var(--border-primary)',
              borderRadius: 'var(--radius-lg)',
              p: 4,
              textAlign: 'center',
            }}
          >
            <Typography sx={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
              No hay horarios disponibles para el día seleccionado.
            </Typography>
          </Paper>
        ) : (
        <Grid container spacing={2}>
          {(() => {
            const slotDate = getNextDateForDay(bookingData.day);
            const now = new Date();
            const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            const isSelectedDayToday = slotDate === todayStr;
            return availableTimeSlots.map((timeSlot) => {
            const slotKey = `${slotDate}|${timeSlot.time}`;
            const isAlreadyBooked = bookedSlotKeys.has(slotKey);
            const isFull = timeSlot.enrolled.length >= timeSlot.capacity;
            let isPast = false;
            if (isSelectedDayToday) {
              const [slotHour, slotMinute] = timeSlot.time.split(':').map(Number);
              isPast = slotHour < now.getHours() || (slotHour === now.getHours() && slotMinute <= now.getMinutes());
            }
            const isDisabled = isAlreadyBooked || isFull || isPast;
            return (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={timeSlot.id}>
              <Card
                onClick={() => !isDisabled && onTimeSlotSelect(timeSlot)}
                sx={{
                  backgroundColor: isDisabled
                    ? 'var(--disabled-bg)'
                    : 'var(--accent-bg)',
                  borderColor: isDisabled
                    ? 'var(--disabled-border)'
                    : 'var(--accent-primary)',
                  border: '0.125rem solid',
                  borderRadius: 'var(--radius-md)',
                  cursor: isDisabled ? 'not-allowed' : 'pointer',
                  transition: 'all 0.3s ease',
                  '&:hover': !isDisabled ? {
                    backgroundColor: 'var(--accent-primary)',
                    borderColor: 'var(--accent-primary)',
                    boxShadow: 'var(--shadow-medium)',
                    transform: 'translateY(-0.125rem)',
                    '& .slot-time, & .slot-icon': {
                      color: '#ffffff',
                    },
                    '& .slot-caption': {
                      color: 'rgba(255,255,255,0.85)',
                    },
                  } : {},
                }}
              >
                <CardContent
                  sx={{
                    minHeight: { xs: '7.5rem', sm: '7.5rem', md: '8.5rem' },
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    p: { xs: 1.5, sm: 2 },
                    '&:last-child': { pb: { xs: 1.5, sm: 2 } },
                    textAlign: "center"
                  }}
                >
                  <Box>
                    <Box sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: { xs: 0.5, sm: 0 },
                      mb: { xs: 0.5, sm: 0.75 },
                      flexDirection: { xs: 'row', sm: 'column' }
                    }}>
                      <AccessTime 
                        className="slot-icon"
                        sx={{ 
                          fontSize: { xs: 20, sm: 24 },
                          mb: { xs: 0, sm: 0.5 },
                          color: isDisabled
                            ? 'var(--disabled-overlay-strong)' 
                            : 'var(--accent-primary)'
                        }} 
                      />
                      <Typography 
                        variant="h6"
                        className="slot-time"
                        sx={{
                          fontWeight: 'bold',
                          color: isDisabled
                            ? 'var(--disabled-overlay-strong)' 
                            : 'var(--text-primary)',
                          fontSize: { xs: '0.95rem', sm: '1.25rem' }
                        }}
                      >
                        {timeSlot.time}
                      </Typography>
                    </Box>
                    <Typography 
                      variant="caption"
                      className="slot-caption"
                      sx={{
                        opacity: 0.8,
                        color: isDisabled
                          ? 'var(--disabled-overlay-medium)' 
                          : 'var(--text-secondary)',
                        fontSize: { xs: '0.75rem', sm: '0.85rem' },
                        display: 'block',
                        mb: { xs: 0.5, sm: 1 }
                      }}
                    >
                      {isAlreadyBooked
                        ? 'Ya tienes este turno'
                        : isPast
                          ? 'Horario pasado'
                          : `${timeSlot.enrolled.length}/${timeSlot.capacity} personas`}
                    </Typography>
                  </Box>
                  
                  <Box
                    sx={{
                      height: { xs: '2rem', sm: '2rem', md: '2.25rem' },
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "center",
                    }}
                  >
                    {timeSlot.enrolled.length > 0 ? (
                      <AvatarGroup
                        max={3}
                        sx={{
                          justifyContent: "center",
                          "& .MuiAvatar-root": {
                            width: { xs: '1.5rem', sm: '1.75rem', md: '2rem' },
                            height: { xs: '1.5rem', sm: '1.75rem', md: '2rem' },
                            fontSize: { xs: "0.75rem", sm: "0.8rem", md: "0.85rem" },
                            border: '0.125rem solid var(--surface-primary)',
                            boxShadow: '0 0.125rem 0.25rem rgba(0,0,0,0.15)'
                          },
                          "& .MuiAvatarGroup-avatar": {
                            width: { xs: '1.5rem', sm: '1.75rem', md: '2rem' },
                            height: { xs: '1.5rem', sm: '1.75rem', md: '2rem' },
                            fontSize: { xs: "0.75rem", sm: "0.8rem", md: "0.85rem" },
                            bgcolor: 'var(--text-secondary)',
                            color: 'white',
                            border: '0.125rem solid var(--surface-primary)'
                          }
                        }}
                      >
                        {timeSlot.enrolled.map((person) => (
                          <Avatar
                            key={person.id}
                            src={person.avatarUrl || undefined}
                            alt={person.name}
                            sx={{
                              bgcolor: "var(--accent-primary)",
                              color: "white",
                              fontWeight: 'bold'
                            }}
                          />
                        ))}
                      </AvatarGroup>
                    ) : (
                      <Box className="slot-caption" sx={{ 
                        height: { xs: '1.5rem', sm: '1.75rem', md: '2rem' },
                        display: 'flex',
                        alignItems: 'center',
                        color: 'var(--text-secondary)',
                        opacity: 0.6,
                        fontSize: { xs: '0.75rem', sm: '0.8rem', md: '0.85rem' }
                      }}>
                        Sin participantes
                      </Box>
                    )}
                  </Box>
                </CardContent>
              </Card>
            </Grid>
            );
          });
          })()}
        </Grid>
        )}
      </Box>
    );
  }

  if (activeStep === 2) {
    return (
      <Box>
        <Typography 
          variant="h6" 
          sx={{
            color: 'var(--text-primary)',
            mb: 2,
            fontWeight: 'bold',
            textAlign: 'center'
          }}
        >
          Confirmar reserva
        </Typography>
        <Paper
          sx={{
            backgroundColor: 'var(--bg-secondary)',
            border: '0.125rem solid var(--accent-primary)',
            borderRadius: 'var(--radius-lg)',
            p: { xs: 2, sm: 3 },
            mb: 2,
            boxShadow: 'var(--shadow-medium)'
          }}
        >
          <Box className="text-center">
            <CheckCircle
              sx={{ 
                fontSize: 40, 
                color: "var(--accent-primary)", 
                mb: 1.5
              }}
            />
            <Typography
              variant="h5"
              sx={{
                color: 'var(--text-primary)',
                fontWeight: 'bold',
                mb: 1,
                fontSize: { xs: '1.25rem', sm: '1.5rem' }
              }}
            >
              {bookingData.day} - {bookingData.timeSlot?.time}
            </Typography>
            <Typography 
              variant="body1" 
              sx={{
                color: 'var(--text-secondary)',
                mb: 2,
                fontSize: { xs: '0.9rem', sm: '1rem' },
                fontWeight: 500
              }}
            >
              {new Date(
                `${getNextDateForDay(bookingData.day)}T00:00:00`
              ).toLocaleDateString("es-ES", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </Typography>

            {bookingData.timeSlot &&
              bookingData.timeSlot.enrolled.length > 0 && (
                <Box>
                  <Typography
                    variant="body2"
                    sx={{
                      color: 'var(--text-secondary)',
                      mb: 2,
                      fontSize: '1rem',
                      fontWeight: 500
                    }}
                  >
                    Otros participantes:
                  </Typography>
                  <Box className="flex flex-wrap gap-2 justify-center">
                    {bookingData.timeSlot.enrolled.map((person) => (
                      <Chip
                        key={person.id}
                        avatar={
                          <Avatar
                            src={person.avatarUrl || undefined}
                            alt={person.name}
                            sx={{
                              bgcolor: "var(--accent-primary)",
                              color: "white",
                            }}
                          />
                        }
                        label={person.name}
                        variant="outlined"
                        sx={{
                          borderColor: "var(--border-primary)",
                          color: "var(--text-primary)",
                          backgroundColor: "var(--surface-secondary)",
                          "& .MuiChip-label": {
                            color: "var(--text-primary)",
                            fontWeight: 500
                          },
                        }}
                      />
                    ))}
                  </Box>
                </Box>
              )}
          </Box>
        </Paper>
      </Box>
    );
  }

  return null;
};
