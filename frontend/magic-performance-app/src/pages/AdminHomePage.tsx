import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Chip,
  Avatar,
  AvatarGroup,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Divider,
  Paper,
} from '@mui/material';
import {
  ExpandMore,
  CalendarMonth,
  Schedule,
  People,
  FitnessCenter,
} from '@mui/icons-material';
import { LogType, APP_CONSTANTS } from '../helpers/constants';
import { consoleLog } from '../helpers/consoleLogger';
import type { DayId } from '../helpers/dayUtils';
import { getDateForDayInCurrentWeek, isPastDate } from '../helpers/dayUtils';
import {
  buildClassDaysFromAvailableSlots,
  buildTimeSlotsFromAvailableSlots,
} from '../helpers/weeklySlots';
import { formatTrainingDate } from '../helpers/dayUtils';
import AppPageScaffold from '../components/AppPageScaffold';
import type { ClassDay, AdminTimeSlot } from '../interfaces/AdminInterfaces';
import type { RosterSlotInfo } from '../interfaces/BookingInterfaces';
import AppLogo from '../components/AppLogo';
import PageHeroHeader from '../components/PageHeroHeader';
import ConfirmationDialog from '../components/ConfirmationDialog';
import { useToastNotification } from '../hooks/useToastNotification';
import { userMovementService } from '../services/userMovementService';
import { weeklySlotsService } from '../services/weeklySlotsService';

// Extended interface for enrolled users with full details
interface EnrolledUserDetails {
  id: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string;
}

// Schedule session with full enrollment details
interface ScheduleSession {
  id: string;
  day: string;
  dayId: string;
  time: string;
  date: string;
  capacity: number;
  enrolled: EnrolledUserDetails[];
}

interface SelectedEnrollment {
  session: ScheduleSession;
  user: EnrolledUserDetails;
}



function AdminHomePage() {
  const [classDays, setClassDays] = useState<ClassDay[]>([]);
  const [timeSlots, setTimeSlots] = useState<AdminTimeSlot[]>([]);
  const [defaultSlotCapacity, setDefaultSlotCapacity] = useState<number>(APP_CONSTANTS.DEFAULT_SESSION_CAPACITY);
  const [isLoadingConfig, setIsLoadingConfig] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [rosterByDay, setRosterByDay] = useState<Record<string, RosterSlotInfo[]>>({});
  const [selectedEnrollment, setSelectedEnrollment] = useState<SelectedEnrollment | null>(null);
  const [isCancellingEnrollment, setIsCancellingEnrollment] = useState(false);
  const fetchedDaysRef = useRef<Set<string>>(new Set());
  const { toast, showError, showSuccess, hideToast } = useToastNotification();

  // Load configuration data
  useEffect(() => {
    const loadConfiguration = async () => {
      setIsLoadingConfig(true);
      setLoadError(null);

      try {
        const weeklySlots = await weeklySlotsService.getWeeklySlots();
        setClassDays(buildClassDaysFromAvailableSlots(weeklySlots.availableSlots));
        setTimeSlots(buildTimeSlotsFromAvailableSlots(weeklySlots.availableSlots));
        setDefaultSlotCapacity(weeklySlots.defaultCapacity);
      } catch (error) {
        consoleLog(LogType.ERROR, 'Failed to load weekly slots for admin home', error);
        setLoadError('No se pudieron cargar los horarios configurados');
      } finally {
        setIsLoadingConfig(false);
      }
    };

    void loadConfiguration();
  }, []);

  const fetchRosterForDay = useCallback(async (dayId: string) => {
    if (fetchedDaysRef.current.has(dayId)) return;
    fetchedDaysRef.current.add(dayId);
    try {
      const slots = await weeklySlotsService.getWeeklyRosterSlots(dayId as DayId);
      setRosterByDay(prev => ({ ...prev, [dayId]: slots }));
    } catch (error) {
      consoleLog(LogType.ERROR, `Failed to load roster for day ${dayId}`, error);
      fetchedDaysRef.current.delete(dayId);
    }
  }, []);

  const handleAccordionChange = useCallback(
    (dayId: string) => (_: React.SyntheticEvent, expanded: boolean) => {
      if (expanded) {
        void fetchRosterForDay(dayId);
      }
    },
    [fetchRosterForDay]
  );

  // Build upcoming schedule sessions for current week
  const upcomingSchedule = useMemo(() => {
    const sessions: ScheduleSession[] = [];
    
    // Get enabled class days only
    const enabledDays = classDays.filter(day => day.enabled);
    
    enabledDays.forEach(classDay => {
      // Get time slots for this day
      const daySessions = timeSlots.filter(
        slot => slot.day === classDay.id && slot.enabled
      );
      
      // Get the date for this day in current week
      const dateStr = getDateForDayInCurrentWeek(classDay.id);
      
      // Skip if no date or if it's in the past
      if (!dateStr || isPastDate(dateStr)) {
        return;
      }
      
      const dayRoster = rosterByDay[classDay.id];

      daySessions.forEach(slot => {
        const rosterSlot = dayRoster?.find(r => r.time === slot.time);

        const enrolledUsers: EnrolledUserDetails[] = rosterSlot?.enrolled?.map(user => {
          const nameParts = (user.name ?? '').split(' ');
          return {
            id: user.id,
            firstName: nameParts[0] || 'Usuario',
            lastName: nameParts.slice(1).join(' '),
            avatarUrl: user.avatarUrl,
          };
        }) ?? [];
        
        sessions.push({
          id: `${classDay.id}-${slot.time}`,
          day: classDay.name,
          dayId: classDay.id,
          time: slot.time,
          date: dateStr,
          capacity: rosterSlot?.capacity ?? defaultSlotCapacity,
          enrolled: enrolledUsers,
        });
      });
    });
    
    // Sort by date and time
    return sessions.sort((a, b) => {
      const dateCompare = a.date.localeCompare(b.date);
      if (dateCompare !== 0) return dateCompare;
      return a.time.localeCompare(b.time);
    });
  }, [classDays, defaultSlotCapacity, timeSlots, rosterByDay]);

  // Group sessions by day
  const sessionsByDay = useMemo(() => {
    const grouped = new Map<string, ScheduleSession[]>();
    
    upcomingSchedule.forEach(session => {
      const key = `${session.date}-${session.day}`;
      if (!grouped.has(key)) {
        grouped.set(key, []);
      }
      grouped.get(key)!.push(session);
    });
    
    return Array.from(grouped.entries()).map(([, sessions]) => ({
      date: sessions[0].date,
      dayName: sessions[0].day,
      dayId: sessions[0].dayId,
      sessions: sessions.sort((a, b) => a.time.localeCompare(b.time)),
    }));
  }, [upcomingSchedule]);

  // Auto-fetch roster for the first visible day
  useEffect(() => {
    if (!isLoadingConfig && sessionsByDay.length > 0) {
      void fetchRosterForDay(sessionsByDay[0].dayId);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoadingConfig, sessionsByDay.length]);

  // Calculate stats
  const stats = useMemo(() => {
    const totalSessions = upcomingSchedule.length;
    const totalEnrollments = upcomingSchedule.reduce(
      (sum, session) => sum + session.enrolled.length,
      0
    );
    const totalCapacity = upcomingSchedule.reduce(
      (sum, session) => sum + session.capacity,
      0
    );
    const occupancyRate = totalCapacity > 0 
      ? Math.round((totalEnrollments / totalCapacity) * 100) 
      : 0;
    
    return {
      totalSessions,
      totalEnrollments,
      totalCapacity,
      occupancyRate,
    };
  }, [upcomingSchedule]);

  const handleOpenCancelDialog = useCallback((session: ScheduleSession, user: EnrolledUserDetails) => {
    setSelectedEnrollment({ session, user });
  }, []);

  const handleCloseCancelDialog = useCallback(() => {
    if (isCancellingEnrollment) {
      return;
    }
    setSelectedEnrollment(null);
  }, [isCancellingEnrollment]);

  const handleConfirmCancelEnrollment = useCallback(async () => {
    if (!selectedEnrollment) {
      return;
    }

    const { session, user } = selectedEnrollment;

    setIsCancellingEnrollment(true);

    try {
      await userMovementService.createUserMovement({
        userId: user.id,
        movementType: 'cancel',
        fromSlot: `${session.date}|${session.time}`,
      });

      fetchedDaysRef.current.delete(session.dayId);
      await fetchRosterForDay(session.dayId);
      showSuccess('Entrenamiento cancelado correctamente.');
      setSelectedEnrollment(null);
    } catch (error) {
      consoleLog(LogType.ERROR, 'Failed to cancel user booking from admin panel', error);
      showError('No se pudo cancelar el entrenamiento. Intenta nuevamente.');
    } finally {
      setIsCancellingEnrollment(false);
    }
  }, [fetchRosterForDay, selectedEnrollment, showError, showSuccess]);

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

          {/* Stats Cards */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(2, 1fr)',
                sm: 'repeat(4, 1fr)',
              },
              gap: 2,
              mb: 4,
            }}
          >
            <Card
              elevation={0}
              sx={{
                backgroundColor: 'var(--surface-secondary)',
                border: '0.0625rem solid var(--border-primary)',
                borderRadius: '1rem',
                textAlign: 'center',
                p: 2,
              }}
            >
              <CalendarMonth sx={{ fontSize: 32, color: 'var(--accent-primary)', mb: 1 }} />
              <Typography variant="h4" sx={{ color: 'var(--text-primary)', fontWeight: 'bold' }}>
                {stats.totalSessions}
              </Typography>
              <Typography variant="body2" sx={{ color: 'var(--text-secondary)' }}>
                Sesiones
              </Typography>
            </Card>
            <Card
              elevation={0}
              sx={{
                backgroundColor: 'var(--surface-secondary)',
                border: '0.0625rem solid var(--border-primary)',
                borderRadius: '1rem',
                textAlign: 'center',
                p: 2,
              }}
            >
              <People sx={{ fontSize: 32, color: '#4ade80', mb: 1 }} />
              <Typography variant="h4" sx={{ color: 'var(--text-primary)', fontWeight: 'bold' }}>
                {stats.totalEnrollments}
              </Typography>
              <Typography variant="body2" sx={{ color: 'var(--text-secondary)' }}>
                Inscriptos
              </Typography>
            </Card>
            <Card
              elevation={0}
              sx={{
                backgroundColor: 'var(--surface-secondary)',
                border: '0.0625rem solid var(--border-primary)',
                borderRadius: '1rem',
                textAlign: 'center',
                p: 2,
              }}
            >
              <Schedule sx={{ fontSize: 32, color: '#f59e0b', mb: 1 }} />
              <Typography variant="h4" sx={{ color: 'var(--text-primary)', fontWeight: 'bold' }}>
                {stats.totalCapacity}
              </Typography>
              <Typography variant="body2" sx={{ color: 'var(--text-secondary)' }}>
                Capacidad
              </Typography>
            </Card>
            <Card
              elevation={0}
              sx={{
                backgroundColor: 'var(--surface-secondary)',
                border: '0.0625rem solid var(--border-primary)',
                borderRadius: '1rem',
                textAlign: 'center',
                p: 2,
              }}
            >
              <FitnessCenter sx={{ fontSize: 32, color: '#60a5fa', mb: 1 }} />
              <Typography variant="h4" sx={{ color: 'var(--text-primary)', fontWeight: 'bold' }}>
                {stats.occupancyRate}%
              </Typography>
              <Typography variant="body2" sx={{ color: 'var(--text-secondary)' }}>
                Ocupación
              </Typography>
            </Card>
          </Box>

          {/* Section Title */}
          <Typography
            variant="h5"
            className="font-bold mb-6"
            sx={{
              fontWeight: 600,
              color: 'var(--text-primary)',
              textAlign: 'center',
              mb: 3,
            }}
          >
            Entrenamientos de la Semana
          </Typography>

          {/* No sessions message */}
          {isLoadingConfig && (
            <Paper
              elevation={0}
              sx={{
                backgroundColor: 'var(--surface-secondary)',
                borderRadius: '1rem',
                border: '0.125rem dashed var(--border-primary)',
                p: 4,
                textAlign: 'center',
                mb: 2,
              }}
            >
              <Typography
                variant="h6"
                sx={{
                  color: 'var(--text-secondary)',
                  fontWeight: 600,
                }}
              >
                Cargando horarios configurados...
              </Typography>
            </Paper>
          )}

          {!isLoadingConfig && loadError && (
            <Paper
              elevation={0}
              sx={{
                backgroundColor: 'var(--surface-secondary)',
                borderRadius: '1rem',
                border: '0.125rem dashed var(--border-primary)',
                p: 4,
                textAlign: 'center',
                mb: 2,
              }}
            >
              <Typography
                variant="h6"
                sx={{
                  color: 'var(--text-primary)',
                  mb: 1,
                  fontWeight: 600,
                }}
              >
                {loadError}
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  color: 'var(--text-secondary)',
                }}
              >
                Verificá la configuración en Gestión de Horarios.
              </Typography>
            </Paper>
          )}

          {!isLoadingConfig && !loadError && sessionsByDay.length === 0 && (
            <Paper
              elevation={0}
              sx={{
                backgroundColor: 'var(--surface-secondary)',
                borderRadius: '1rem',
                border: '0.125rem dashed var(--border-primary)',
                p: 4,
                textAlign: 'center',
              }}
            >
              <FitnessCenter sx={{ fontSize: 48, color: 'var(--text-secondary)', mb: 2 }} />
              <Typography
                variant="h6"
                sx={{
                  color: 'var(--text-secondary)',
                  mb: 1,
                  fontWeight: 600,
                }}
              >
                No hay entrenamientos programados
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  color: 'var(--text-secondary)',
                  opacity: 0.8,
                }}
              >
                Configura los días y horarios en Gestión de Horarios
              </Typography>
            </Paper>
          )}

          {/* Schedule by Day */}
          {sessionsByDay.map(({ date, dayName, dayId, sessions }, index) => {
            // Parse date with proper timezone handling
            const [year, month, day] = date.split('-').map(Number);
            const dateObj = new Date(year, month - 1, day);
            const formattedDate = dateObj.toLocaleDateString('es-ES', {
              weekday: 'long',
              day: '2-digit',
              month: 'long',
            });

            return (
              <Accordion
                key={`${date}-${dayName}`}
                defaultExpanded={index === 0}
                onChange={handleAccordionChange(dayId)}
                elevation={0}
                sx={{
                  backgroundColor: 'var(--surface-secondary)',
                  border: '0.0625rem solid var(--border-primary)',
                  borderRadius: '1rem !important',
                  mb: 2,
                  '&:before': { display: 'none' },
                  '&.Mui-expanded': {
                    margin: '0 0 16px 0 !important',
                  },
                }}
              >
                <AccordionSummary
                  expandIcon={<ExpandMore sx={{ color: 'var(--text-primary)' }} />}
                  sx={{
                    borderRadius: '1rem',
                    '&.Mui-expanded': {
                      borderBottomLeftRadius: 0,
                      borderBottomRightRadius: 0,
                    },
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flex: 1 }}>
                    <CalendarMonth sx={{ color: 'var(--accent-primary)', fontSize: 28 }} />
                    <Box sx={{ flex: 1 }}>
                      <Typography
                        variant="h6"
                        sx={{
                          color: 'var(--text-primary)',
                          fontWeight: 'bold',
                          textTransform: 'capitalize',
                        }}
                      >
                        {dayName}
                      </Typography>
                      <Typography variant="body2" sx={{ color: 'var(--text-secondary)' }}>
                        {formattedDate}
                      </Typography>
                    </Box>
                    <Chip
                      label={`${sessions.length} ${sessions.length === 1 ? 'sesión' : 'sesiones'}`}
                      size="small"
                      sx={{
                        bgcolor: 'var(--accent-primary)',
                        color: 'var(--button-text)',
                        fontWeight: 600,
                      }}
                    />
                  </Box>
                </AccordionSummary>
                <AccordionDetails sx={{ p: 3, pt: 2 }}>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: {
                        xs: '1fr',
                        sm: 'repeat(2, 1fr)',
                        md: 'repeat(3, 1fr)',
                      },
                      gap: 2,
                    }}
                  >
                    {sessions.map((session) => (
                      <Card
                        key={session.id}
                        elevation={0}
                        sx={{
                          backgroundColor: 'var(--bg-primary)',
                          border: '0.0625rem solid var(--border-primary)',
                          borderRadius: '0.75rem',
                          transition: 'all 0.3s ease',
                          '&:hover': {
                            borderColor: 'var(--accent-primary)',
                            boxShadow: 'var(--shadow-medium)',
                          },
                          }}
                        >
                          <CardContent sx={{ p: 2 }}>
                            {/* Time Header */}
                            <Box
                              sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                mb: 2,
                              }}
                            >
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Schedule sx={{ color: 'var(--accent-primary)', fontSize: 20 }} />
                                <Typography
                                  variant="h6"
                                  sx={{
                                    color: 'var(--text-primary)',
                                    fontWeight: 'bold',
                                  }}
                                >
                                  {session.time}
                                </Typography>
                              </Box>
                              <Chip
                                label={`${session.enrolled.length}/${session.capacity}`}
                                size="small"
                                sx={{
                                  bgcolor:
                                    session.enrolled.length >= session.capacity
                                      ? '#f87171'
                                      : session.enrolled.length > 0
                                      ? '#4ade80'
                                      : 'var(--surface-secondary)',
                                  color:
                                    session.enrolled.length > 0 ? 'white' : 'var(--text-secondary)',
                                  fontWeight: 600,
                                }}
                              />
                            </Box>

                            <Divider sx={{ mb: 2, borderColor: 'var(--border-primary)' }} />

                            {/* Enrolled Users */}
                            {session.enrolled.length > 0 ? (
                              <Box>
                                <Typography
                                  variant="caption"
                                  sx={{
                                    color: 'var(--text-secondary)',
                                    fontWeight: 600,
                                    mb: 1,
                                    display: 'block',
                                  }}
                                >
                                  Participantes:
                                </Typography>
                                
                                {/* Avatar Group */}
                                <Box sx={{ mb: 2, display: 'flex', justifyContent: 'center' }}>
                                  <AvatarGroup
                                    max={4}
                                    sx={{
                                      '& .MuiAvatar-root': {
                                        width: 32,
                                        height: 32,
                                        fontSize: '0.875rem',
                                        border: '2px solid var(--surface-primary)',
                                      },
                                      '& .MuiAvatarGroup-avatar': {
                                        bgcolor: 'var(--text-secondary)',
                                        color: 'white',
                                        fontSize: '0.75rem',
                                      },
                                    }}
                                  >
                                    {session.enrolled.map((user) => (
                                      <Avatar
                                        key={user.id}
                                        src={user.avatarUrl}
                                        alt={`${user.firstName} ${user.lastName}`}
                                        sx={{
                                          bgcolor: 'var(--accent-primary)',
                                          color: 'white',
                                          fontWeight: 'bold',
                                        }}
                                      />
                                    ))}
                                  </AvatarGroup>
                                </Box>

                                {/* User List */}
                                <Box sx={{ maxHeight: '150px', overflowY: 'auto', px: 1 }}>
                                  {session.enrolled.map((user, idx) => (
                                    <Box
                                      key={user.id}
                                      role="button"
                                      tabIndex={0}
                                      onClick={() => handleOpenCancelDialog(session, user)}
                                      onKeyDown={(event) => {
                                        if (event.key === 'Enter' || event.key === ' ') {
                                          event.preventDefault();
                                          handleOpenCancelDialog(session, user);
                                        }
                                      }}
                                      sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 1,
                                        mb: idx < session.enrolled.length - 1 ? 1 : 0,
                                        px: 1,
                                        py: 0.5,
                                        borderRadius: '0.5rem',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s ease',
                                        '&:hover': {
                                          backgroundColor: 'var(--surface-hover)',
                                        },
                                        '&:focus-visible': {
                                          outline: '2px solid var(--accent-primary)',
                                          outlineOffset: '1px',
                                        },
                                      }}
                                    >
                                      <Avatar
                                        src={user.avatarUrl}
                                        alt={`${user.firstName} ${user.lastName}`}
                                        sx={{
                                          width: 24,
                                          height: 24,
                                          fontSize: '0.75rem',
                                          bgcolor: 'var(--accent-primary)',
                                        }}
                                      />
                                      <Typography
                                        variant="body2"
                                        sx={{
                                          color: 'var(--text-primary)',
                                          fontSize: '0.875rem',
                                        }}
                                      >
                                        {user.firstName} {user.lastName}
                                      </Typography>
                                    </Box>
                                  ))}
                                </Box>
                              </Box>
                            ) : (
                              <Box
                                sx={{
                                  textAlign: 'center',
                                  py: 2,
                                  color: 'var(--text-secondary)',
                                  opacity: 0.6,
                                }}
                              >
                                <People sx={{ fontSize: 32, mb: 1 }} />
                                <Typography variant="body2" sx={{ fontSize: '0.875rem' }}>
                                  Sin inscripciones
                                </Typography>
                              </Box>
                            )}
                          </CardContent>
                        </Card>
                    ))}
                  </Box>
                </AccordionDetails>
              </Accordion>
            );
          })}

          <ConfirmationDialog
            open={selectedEnrollment !== null}
            onClose={handleCloseCancelDialog}
            onConfirm={() => {
              if (!isCancellingEnrollment) void handleConfirmCancelEnrollment();
            }}
            title="Cancelar entrenamiento"
            message={
              selectedEnrollment
                ? `¿Querés cancelar el entrenamiento programado ${formatTrainingDate(selectedEnrollment.session.date)} a las ${selectedEnrollment.session.time} de ${selectedEnrollment.user.firstName} ${selectedEnrollment.user.lastName}?`
                : ''
            }
            cancelText="Cancelar"
            confirmText={isCancellingEnrollment ? 'Confirmando...' : 'Confirmar'}
          />
    </AppPageScaffold>
  );
}

export default AdminHomePage;
