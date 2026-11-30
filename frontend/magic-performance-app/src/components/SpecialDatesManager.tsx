import { useState, useEffect, useCallback } from 'react';
import { LogType } from '../helpers/constants';
import { DAY_NAMES_SUNDAY_FIRST, parseLocalIsoDate } from '../helpers/dayUtils';
import { consoleLog } from '../helpers/consoleLogger';
import {
  Box,
  Typography,
  Card,
  CardContent,
  CardHeader,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  IconButton,
  TextField,
  Grid,
  Paper,
  Chip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Divider,
  Collapse
} from '@mui/material';
import { TransitionGroup } from 'react-transition-group';
import {
  Add,
  Delete,
  EventBusy,
  EventAvailable,
  Close,
  Cancel,
  Save
} from '@mui/icons-material';
import type { AdminException, NoClassDate, AdditionalActivityDate, ClassDay, AdminTimeSlot } from '../interfaces/AdminInterfaces';
import { useToastNotification } from '../hooks/useToastNotification';
import { specialDatesService } from '../services/specialDatesService';
import ToastNotification from './ToastNotification';

type CancellationScope = 'full-day' | 'slot';

type SpecialDatesManagerProps = {
  classDays: ClassDay[];
  timeSlots: AdminTimeSlot[];
};

const DAY_IDS_SUNDAY_FIRST = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

function sortDatesByDate<T extends { date: string }>(dates: T[]): T[] {
  return [...dates].sort((left, right) => left.date.localeCompare(right.date));
}

function mapNoClassDate(exception: AdminException, formatDateForDisplay: (date: string) => string): NoClassDate {
  return {
    id: exception.id,
    date: exception.date,
    name: formatDateForDisplay(exception.date),
    reason: exception.reason,
    timeSlots: exception.timeSlots ? [...exception.timeSlots].sort() : undefined,
  };
}

function mapAdditionalActivityDate(exception: AdminException, formatDateForDisplay: (date: string) => string): AdditionalActivityDate {
  return {
    id: exception.id,
    date: exception.date,
    name: formatDateForDisplay(exception.date),
    timeSlots: [...(exception.timeSlots ?? [])].sort(),
  };
}

function SpecialDatesManager({ classDays, timeSlots }: SpecialDatesManagerProps) {
  const [noClassDates, setNoClassDates] = useState<NoClassDate[]>([]);
  const [additionalActivityDates, setAdditionalActivityDates] = useState<AdditionalActivityDate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);
  const [isNoClassDialogOpen, setIsNoClassDialogOpen] = useState(false);
  const [isActivityDialogOpen, setIsActivityDialogOpen] = useState(false);
  const { toast, showError, showSuccess, hideToast } = useToastNotification();

  // No Class Date form state
  const [newNoClassDate, setNewNoClassDate] = useState('');
  const [newNoClassReason, setNewNoClassReason] = useState('');
  const [newNoClassScope, setNewNoClassScope] = useState<CancellationScope>('full-day');
  const [newNoClassSlot, setNewNoClassSlot] = useState('');

  // Activity Date form state
  const [newActivityDate, setNewActivityDate] = useState('');
  const [newActivityTime, setNewActivityTime] = useState('');
  const [currentActivityTimeSlots, setCurrentActivityTimeSlots] = useState<string[]>([]);

  const loadData = useCallback(async () => {
    setIsLoading(true);

    try {
      const exceptions = await specialDatesService.getExceptions();
      setNoClassDates(sortDatesByDate(
        exceptions
          .filter((item) => item.exceptionType === 'cancel')
          .map((item) => mapNoClassDate(item, formatDateForDisplay))
      ));
      setAdditionalActivityDates(sortDatesByDate(
        exceptions
          .filter((item) => item.exceptionType === 'extra')
          .map((item) => mapAdditionalActivityDate(item, formatDateForDisplay))
      ));
    } catch (error) {
      consoleLog(LogType.ERROR, 'Failed to load exceptions from API', error);
      showError('No se pudieron cargar las fechas especiales');
    } finally {
      setIsLoading(false);
    }
  }, [showError]);

  // Load initial data
  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Format date for display
  const formatDateForDisplay = (dateStr: string): string => {
    const date = parseLocalIsoDate(dateStr);
    const months = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

    if (!date) {
      return dateStr;
    }
    
    const dayName = DAY_NAMES_SUNDAY_FIRST[date.getDay()];
    const day = date.getDate();
    const month = months[date.getMonth()];
    const year = date.getFullYear();
    
    return `${dayName} ${day} de ${month} ${year}`;
  };

  const getDayIdForDate = (dateStr: string): string | null => {
    const date = parseLocalIsoDate(dateStr);

    if (!date) {
      return null;
    }

    return DAY_IDS_SUNDAY_FIRST[date.getDay()];
  };

  const getValidClassTimeSlotsForDate = (dateStr: string): string[] => {
    const dayId = getDayIdForDate(dateStr);

    if (!dayId) {
      return [];
    }

    const isClassDay = classDays.some((day) => day.enabled && day.id === dayId);

    if (!isClassDay) {
      return [];
    }

    return Array.from(
      new Set(
        timeSlots
          .filter((slot) => slot.enabled && slot.day === dayId)
          .map((slot) => slot.time)
      )
    ).sort();
  };

  // No Class Date handlers
  const handleAddNoClassDate = async () => {
    if (!newNoClassDate) return;

    const dayId = getDayIdForDate(newNoClassDate);
    const isClassDay = Boolean(dayId && classDays.some((day) => day.enabled && day.id === dayId));

    if (!isClassDay) {
      showError('La fecha seleccionada no coincide con un día de clases configurado');
      return;
    }

    const validSlots = getValidClassTimeSlotsForDate(newNoClassDate);

    if (newNoClassScope === 'slot') {
      if (!newNoClassSlot) {
        showError('Debe seleccionar un horario para cancelar');
        return;
      }

      if (!validSlots.includes(newNoClassSlot)) {
        showError('El horario seleccionado no es válido para ese día');
        return;
      }
    }

    const dateExists = noClassDates.some(d => d.date === newNoClassDate);
    
    if (dateExists) {
      showError('Esta fecha ya está configurada como día sin clases');
      return;
    }

    const activityDateExists = additionalActivityDates.some(d => d.date === newNoClassDate);

    if (activityDateExists) {
      showError('Esta fecha ya está configurada como fecha de actividad adicional');
      return;
    }

    setIsSubmitting(true);

    try {
      const created = await specialDatesService.createException({
        date: newNoClassDate,
        exceptionType: 'cancel',
        reason: newNoClassReason.trim() || undefined,
        timeSlots: newNoClassScope === 'slot' ? [newNoClassSlot] : undefined,
      });

      setNoClassDates((currentDates) => sortDatesByDate([
        ...currentDates,
        mapNoClassDate(created, formatDateForDisplay),
      ]));
      setNewNoClassDate('');
      setNewNoClassReason('');
      setNewNoClassScope('full-day');
      setNewNoClassSlot('');
      setIsNoClassDialogOpen(false);
      showSuccess('Día sin clases agregado correctamente');
    } catch (error) {
      consoleLog(LogType.ERROR, 'Failed to create cancelled exception', error);
      showError('No se pudo guardar el día sin clases');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteNoClassDate = async (id: string) => {
    setIsDeletingId(id);

    try {
      await specialDatesService.deleteException(id);
      setNoClassDates((currentDates) => currentDates.filter((date) => date.id !== id));
      showSuccess('Día sin clases eliminado correctamente');
    } catch (error) {
      consoleLog(LogType.ERROR, 'Failed to delete cancelled exception', error);
      showError('No se pudo eliminar el día sin clases');
    } finally {
      setIsDeletingId(null);
    }
  };

  // Activity Date handlers
  const handleAddTimeSlot = () => {
    if (!newActivityTime) return;

    if (currentActivityTimeSlots.includes(newActivityTime)) {
      showError('Este horario ya está agregado');
      return;
    }

    setCurrentActivityTimeSlots([...currentActivityTimeSlots, newActivityTime].sort());
    setNewActivityTime('');
  };

  const handleRemoveTimeSlot = (time: string) => {
    setCurrentActivityTimeSlots(currentActivityTimeSlots.filter(t => t !== time));
  };

  const handleAddActivityDate = async () => {
    if (!newActivityDate || currentActivityTimeSlots.length === 0) {
      showError('Debe seleccionar una fecha y al menos un horario');
      return;
    }

    const dateExists = additionalActivityDates.some(d => d.date === newActivityDate);
    
    if (dateExists) {
      showError('Esta fecha ya está configurada como día de actividad adicional');
      return;
    }

    const isNoClassDate = noClassDates.some(d => d.date === newActivityDate);

    if (isNoClassDate) {
      showError('Esta fecha ya está configurada como día sin clases');
      return;
    }

    setIsSubmitting(true);

    try {
      const created = await specialDatesService.createException({
        date: newActivityDate,
        exceptionType: 'extra',
        timeSlots: [...currentActivityTimeSlots],
      });

      setAdditionalActivityDates((currentDates) => sortDatesByDate([
        ...currentDates,
        mapAdditionalActivityDate(created, formatDateForDisplay),
      ]));
      setNewActivityDate('');
      setCurrentActivityTimeSlots([]);
      setIsActivityDialogOpen(false);
      showSuccess('Día de actividad adicional agregado correctamente');
    } catch (error) {
      consoleLog(LogType.ERROR, 'Failed to create additional activity exception', error);
      showError('No se pudo guardar el día de actividad adicional');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteActivityDate = async (id: string) => {
    setIsDeletingId(id);

    try {
      await specialDatesService.deleteException(id);
      setAdditionalActivityDates((currentDates) => currentDates.filter((date) => date.id !== id));
      showSuccess('Día de actividad adicional eliminado correctamente');
    } catch (error) {
      consoleLog(LogType.ERROR, 'Failed to delete additional activity exception', error);
      showError('No se pudo eliminar el día de actividad adicional');
    } finally {
      setIsDeletingId(null);
    }
  };

  const handleCloseNoClassDialog = () => {
    setIsNoClassDialogOpen(false);
    setNewNoClassDate('');
    setNewNoClassReason('');
    setNewNoClassScope('full-day');
    setNewNoClassSlot('');
  };

  const handleCloseActivityDialog = () => {
    setIsActivityDialogOpen(false);
    setNewActivityDate('');
    setNewActivityTime('');
    setCurrentActivityTimeSlots([]);
  };

  const selectedNoClassDayId = getDayIdForDate(newNoClassDate);
  const isSelectedNoClassDateValidDay = Boolean(
    selectedNoClassDayId && classDays.some((day) => day.enabled && day.id === selectedNoClassDayId)
  );
  const validNoClassSlots = getValidClassTimeSlotsForDate(newNoClassDate);

  return (
    <Box sx={{ mt: 4 }}>
      <Grid container spacing={{ xs: 2, sm: 3 }} justifyContent="center">
        {/* No Class Dates Section */}
        <Grid size={{ xs: 12, md: 10, lg: 8 }}>
          <Card
            sx={{
              backgroundColor: 'var(--surface-primary)',
              border: '1px solid var(--border-primary)',
              borderRadius: '20px',
              boxShadow: 'var(--shadow-soft)',
              transition: 'var(--transition-theme)',
              overflow: 'hidden',
              margin: { xs: 0.5, sm: 2 }
            }}
          >
            <CardHeader
              avatar={<EventBusy sx={{ color: '#ef4444', fontSize: { xs: 28, sm: 32 } }} />}
              title={
                <Typography 
                  variant="h5" 
                  sx={{ 
                    color: 'var(--text-primary)', 
                    fontWeight: 'bold',
                    fontSize: { xs: '1.25rem', sm: '1.5rem' }
                  }}
                >
                  Días sin Clases
                </Typography>
              }
              subheader={
                <Typography 
                  variant="body2" 
                  sx={{ 
                    color: 'var(--text-secondary)',
                    fontSize: { xs: '0.8rem', sm: '0.875rem' }
                  }}
                >
                  Fechas específicas donde no habrá actividad
                </Typography>
              }
              action={
                <Button
                  onClick={() => setIsNoClassDialogOpen(true)}
                  variant="contained"
                  startIcon={<Add />}
                  sx={{
                    bgcolor: '#ef4444',
                    color: '#ffffff',
                    fontWeight: 'bold',
                    borderRadius: '12px',
                    px: { xs: 2, sm: 3 },
                    py: 1,
                    fontSize: { xs: '0.8rem', sm: '0.9rem' },
                    '&:hover': {
                      bgcolor: '#dc2626',
                      color: '#ffffff',
                      transform: 'translateY(-1px)',
                      boxShadow: 'var(--shadow-medium)'
                    },
                    transition: 'all 0.2s ease'
                  }}
                >
                  <Typography 
                    sx={{ 
                      display: { xs: 'none', sm: 'inline' }
                    }}
                  >
                    Agregar Fecha
                  </Typography>
                  <Typography 
                    sx={{ 
                      display: { xs: 'inline', sm: 'none' }
                    }}
                  >
                    Agregar
                  </Typography>
                </Button>
              }
              sx={{
                backgroundColor: 'var(--bg-secondary)',
                borderBottom: '1px solid var(--border-primary)',
                py: 2
              }}
            />
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              {isLoading ? (
                <Paper
                  sx={{ 
                    p: { xs: 4, sm: 6 },
                    textAlign: 'center',
                    backgroundColor: 'var(--bg-secondary)',
                    border: '2px dashed var(--border-primary)',
                    borderRadius: '16px',
                    transition: 'var(--transition-theme)'
                  }}
                >
                  <Typography 
                    variant="body1" 
                    sx={{ 
                      color: 'var(--text-secondary)',
                      fontWeight: 600
                    }}
                  >
                    Cargando fechas especiales...
                  </Typography>
                </Paper>
              ) : noClassDates.length === 0 ? (
                <Paper
                  sx={{ 
                    p: { xs: 4, sm: 6 },
                    textAlign: 'center',
                    backgroundColor: 'var(--bg-secondary)',
                    border: '2px dashed var(--border-primary)',
                    borderRadius: '16px',
                    transition: 'var(--transition-theme)'
                  }}
                >
                  <EventBusy sx={{ fontSize: 48, color: 'var(--text-secondary)', mb: 2 }} />
                  <Typography 
                    variant="h6" 
                    sx={{ 
                      color: 'var(--text-secondary)',
                      mb: 1,
                      fontWeight: 600
                    }}
                  >
                    No hay fechas configuradas
                  </Typography>
                  <Typography 
                    variant="body2" 
                    sx={{ 
                      color: 'var(--text-secondary)',
                      mb: 3,
                      opacity: 0.8
                    }}
                  >
                    Agrega fechas específicas donde no habrá clases
                  </Typography>
                </Paper>
              ) : (
                <div className="space-y-3">
                  {noClassDates.map((date) => (
                    <Paper
                      key={date.id}
                      sx={{
                        p: { xs: 2, sm: 3 },
                        backgroundColor: 'var(--bg-secondary)',
                        border: '1px solid var(--border-primary)',
                        borderRadius: '16px',
                        transition: 'all 0.3s ease',
                        '&:hover': {
                          borderColor: '#ef4444',
                          boxShadow: 'var(--shadow-medium)',
                          transform: 'translateY(-2px)'
                        }
                      }}
                    >
                      <Box sx={{ 
                        display: 'flex', 
                        flexDirection: 'row',
                        alignItems: 'center', 
                        justifyContent: 'space-between',
                        gap: 1
                      }}>
                        <Box sx={{ flex: 1 }}>
                          <Typography
                            variant="h6"
                            sx={{
                              color: 'var(--text-primary)',
                              fontWeight: 'bold',
                              fontSize: { xs: '0.95rem', sm: '1.1rem' },
                              mb: 0.5
                            }}
                          >
                            {date.name}
                          </Typography>
                          {date.reason && (
                            <Typography
                              variant="body2"
                              sx={{
                                color: 'var(--text-secondary)',
                                fontSize: { xs: '0.75rem', sm: '0.875rem' },
                                fontStyle: 'italic'
                              }}
                            >
                              {date.reason}
                            </Typography>
                          )}
                          {date.timeSlots && date.timeSlots.length > 0 && (
                            <Typography
                              variant="body2"
                              sx={{
                                color: 'var(--text-secondary)',
                                fontSize: { xs: '0.75rem', sm: '0.875rem' },
                                mt: 0.5,
                              }}
                            >
                              Horario cancelado: {date.timeSlots.join(', ')}
                            </Typography>
                          )}
                        </Box>
                        <IconButton
                          size="small"
                          onClick={() => handleDeleteNoClassDate(date.id)}
                          disabled={isDeletingId === date.id}
                          sx={{
                            color: '#ef4444',
                            padding: { xs: '4px', sm: '8px' },
                            '&:hover': {
                              backgroundColor: 'rgba(239, 68, 68, 0.1)',
                              transform: 'scale(1.1)'
                            },
                            transition: 'all 0.2s ease'
                          }}
                        >
                          <Delete fontSize="small" />
                        </IconButton>
                      </Box>
                    </Paper>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Additional Activity Dates Section */}
        <Grid size={{ xs: 12, md: 10, lg: 8 }}>
          <Card
            sx={{
              backgroundColor: 'var(--surface-primary)',
              border: '1px solid var(--border-primary)',
              borderRadius: '20px',
              boxShadow: 'var(--shadow-soft)',
              transition: 'var(--transition-theme)',
              overflow: 'hidden',
              margin: { xs: 0.5, sm: 2 }
            }}
          >
            <CardHeader
              avatar={<EventAvailable sx={{ color: '#10b981', fontSize: { xs: 28, sm: 32 } }} />}
              title={
                <Typography 
                  variant="h5" 
                  sx={{ 
                    color: 'var(--text-primary)', 
                    fontWeight: 'bold',
                    fontSize: { xs: '1.25rem', sm: '1.5rem' }
                  }}
                >
                  Días de Actividad Adicional
                </Typography>
              }
              subheader={
                <Typography 
                  variant="body2" 
                  sx={{ 
                    color: 'var(--text-secondary)',
                    fontSize: { xs: '0.8rem', sm: '0.875rem' }
                  }}
                >
                  Fechas especiales con horarios específicos
                </Typography>
              }
              action={
                <Button
                  onClick={() => setIsActivityDialogOpen(true)}
                  variant="contained"
                  startIcon={<Add />}
                  sx={{
                    bgcolor: '#10b981',
                    color: '#ffffff',
                    fontWeight: 'bold',
                    borderRadius: '12px',
                    px: { xs: 2, sm: 3 },
                    py: 1,
                    fontSize: { xs: '0.8rem', sm: '0.9rem' },
                    '&:hover': {
                      bgcolor: '#059669',
                      color: '#ffffff',
                      transform: 'translateY(-1px)',
                      boxShadow: 'var(--shadow-medium)'
                    },
                    transition: 'all 0.2s ease'
                  }}
                >
                  <Typography 
                    sx={{ 
                      display: { xs: 'none', sm: 'inline' }
                    }}
                  >
                    Agregar Fecha
                  </Typography>
                  <Typography 
                    sx={{ 
                      display: { xs: 'inline', sm: 'none' }
                    }}
                  >
                    Agregar
                  </Typography>
                </Button>
              }
              sx={{
                backgroundColor: 'var(--bg-secondary)',
                borderBottom: '1px solid var(--border-primary)',
                py: 2
              }}
            />
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              {isLoading ? (
                <Paper
                  sx={{ 
                    p: { xs: 4, sm: 6 },
                    textAlign: 'center',
                    backgroundColor: 'var(--bg-secondary)',
                    border: '2px dashed var(--border-primary)',
                    borderRadius: '16px',
                    transition: 'var(--transition-theme)'
                  }}
                >
                  <Typography 
                    variant="body1" 
                    sx={{ 
                      color: 'var(--text-secondary)',
                      fontWeight: 600
                    }}
                  >
                    Cargando fechas especiales...
                  </Typography>
                </Paper>
              ) : additionalActivityDates.length === 0 ? (
                <Paper
                  sx={{ 
                    p: { xs: 4, sm: 6 },
                    textAlign: 'center',
                    backgroundColor: 'var(--bg-secondary)',
                    border: '2px dashed var(--border-primary)',
                    borderRadius: '16px',
                    transition: 'var(--transition-theme)'
                  }}
                >
                  <EventAvailable sx={{ fontSize: 48, color: 'var(--text-secondary)', mb: 2 }} />
                  <Typography 
                    variant="h6" 
                    sx={{ 
                      color: 'var(--text-secondary)',
                      mb: 1,
                      fontWeight: 600
                    }}
                  >
                    No hay fechas configuradas
                  </Typography>
                  <Typography 
                    variant="body2" 
                    sx={{ 
                      color: 'var(--text-secondary)',
                      mb: 3,
                      opacity: 0.8
                    }}
                  >
                    Agrega fechas especiales con actividad adicional
                  </Typography>
                </Paper>
              ) : (
                <div className="space-y-3">
                  {additionalActivityDates.map((date) => (
                    <Paper
                      key={date.id}
                      sx={{
                        p: { xs: 2, sm: 3 },
                        backgroundColor: 'var(--bg-secondary)',
                        border: '1px solid var(--border-primary)',
                        borderRadius: '16px',
                        transition: 'all 0.3s ease',
                        '&:hover': {
                          borderColor: '#10b981',
                          boxShadow: 'var(--shadow-medium)',
                          transform: 'translateY(-2px)'
                        }
                      }}
                    >
                      <Box sx={{ 
                        display: 'flex', 
                        flexDirection: 'row',
                        alignItems: 'flex-start', 
                        justifyContent: 'space-between',
                        gap: 1,
                        mb: 2
                      }}>
                        <Box sx={{ flex: 1 }}>
                          <Typography
                            variant="h6"
                            sx={{
                              color: 'var(--text-primary)',
                              fontWeight: 'bold',
                              fontSize: { xs: '0.95rem', sm: '1.1rem' },
                              mb: 0.5
                            }}
                          >
                            {date.name}
                          </Typography>
                          <Typography
                            variant="body2"
                            sx={{
                              color: 'var(--text-secondary)',
                              fontSize: { xs: '0.75rem', sm: '0.875rem' }
                            }}
                          >
                            {date.timeSlots.length} horarios disponibles
                          </Typography>
                        </Box>
                        <IconButton
                          size="small"
                          onClick={() => handleDeleteActivityDate(date.id)}
                          disabled={isDeletingId === date.id}
                          sx={{
                            color: '#ef4444',
                            padding: { xs: '4px', sm: '8px' },
                            '&:hover': {
                              backgroundColor: 'rgba(239, 68, 68, 0.1)',
                              transform: 'scale(1.1)'
                            },
                            transition: 'all 0.2s ease'
                          }}
                        >
                          <Delete fontSize="small" />
                        </IconButton>
                      </Box>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 0.5, sm: 1 } }}>
                        {date.timeSlots.map((time, index) => (
                          <Chip
                            key={index}
                            label={time}
                            size="small"
                            variant="outlined"
                            sx={{
                              borderColor: '#10b981',
                              color: 'var(--text-primary)',
                              fontFamily: 'monospace',
                              fontWeight: 500,
                              fontSize: { xs: '0.7rem', sm: '0.75rem' },
                              height: { xs: 24, sm: 28 }
                            }}
                          />
                        ))}
                      </Box>
                    </Paper>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* No Class Date Dialog */}
      <Dialog
        open={isNoClassDialogOpen}
        onClose={handleCloseNoClassDialog}
        maxWidth="sm"
        fullWidth
        sx={{
          '& .MuiDialog-paper': {
            backgroundColor: 'var(--surface-primary)',
            border: '1px solid var(--border-primary)',
            borderRadius: '20px',
            boxShadow: 'var(--shadow-strong)'
          }
        }}
      >
        <DialogTitle
          sx={{
            background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
            borderBottom: '1px solid var(--border-primary)',
            py: 3
          }}
        >
          <Box className="flex items-center justify-between">
            <Typography variant="h6" sx={{ color: 'white', fontWeight: 'bold' }}>
              Agregar Día sin Clases
            </Typography>
            <IconButton 
              onClick={handleCloseNoClassDialog} 
              sx={{
                color: 'white',
                backgroundColor: 'rgba(255,255,255,0.1)',
                '&:hover': {
                  backgroundColor: 'rgba(255,255,255,0.2)'
                }
              }}
            >
              <Close />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ p: 3, mt: 2 }}>
          <Box className="space-y-4" sx={{ mt: 1 }}>
            <TextField
              fullWidth
              id="noclass-date"
              name="noClassDate"
              type="date"
              label="Fecha"
              value={newNoClassDate}
              onChange={(e) => {
                setNewNoClassDate(e.target.value);
                setNewNoClassSlot('');
              }}
              InputLabelProps={{ 
                shrink: true,
                sx: {
                  color: 'var(--text-secondary)',
                  '&.Mui-focused': {
                    color: '#ef4444',
                  }
                }
              }}
              sx={{
                '& .MuiOutlinedInput-root': {
                  backgroundColor: 'var(--surface-secondary)',
                  borderRadius: '12px',
                  color: 'var(--text-primary)',
                  '& fieldset': {
                    borderColor: 'var(--border-primary)',
                  },
                  '&:hover fieldset': {
                    borderColor: '#ef4444',
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: '#ef4444',
                  },
                },
                '& .MuiInputLabel-root': {
                  backgroundColor: 'var(--surface-primary)',
                  paddingX: '4px',
                }
              }}
            />
            {newNoClassDate && !classDays?.some((classDay) => classDay.enabled) && (
              <Typography variant="body2" sx={{ color: '#ef4444' }}>
                No hay días de clases configurados disponibles para validar esta fecha.
              </Typography>
            )}
            {newNoClassDate && classDays?.some((classDay) => classDay.enabled) && !isSelectedNoClassDateValidDay && (
              <Typography variant="body2" sx={{ color: '#ef4444' }}>
                La fecha seleccionada no es un día de clases configurado.
              </Typography>
            )}
            <FormControl fullWidth>
              <InputLabel
                id="noclass-scope-label"
                sx={{
                  color: 'var(--text-secondary)',
                  '&.Mui-focused': {
                    color: '#ef4444',
                  },
                }}
              >
                Tipo de cancelación
              </InputLabel>
              <Select
                labelId="noclass-scope-label"
                id="noclass-scope"
                value={newNoClassScope}
                onChange={(e) => {
                  const value = e.target.value as CancellationScope;
                  setNewNoClassScope(value);
                  if (value === 'full-day') {
                    setNewNoClassSlot('');
                  }
                }}
                label="Tipo de cancelación"
                sx={{
                  backgroundColor: 'var(--surface-secondary)',
                  borderRadius: '12px',
                  color: 'var(--text-primary)',
                  '& .MuiOutlinedInput-notchedOutline': {
                    borderColor: 'var(--border-primary)',
                    borderRadius: '12px',
                  },
                  '&:hover .MuiOutlinedInput-notchedOutline': {
                    borderColor: '#ef4444',
                  },
                  '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                    borderColor: '#ef4444',
                  },
                  '& .MuiSelect-icon': {
                    color: 'var(--text-secondary)',
                  },
                }}
              >
                <MenuItem value="full-day">Cancelar todo el día</MenuItem>
                <MenuItem value="slot">Cancelar un horario</MenuItem>
              </Select>
            </FormControl>
            {newNoClassScope === 'slot' && (
              <FormControl fullWidth disabled={!newNoClassDate || !isSelectedNoClassDateValidDay}>
                <InputLabel
                  id="noclass-slot-label"
                  sx={{
                    color: 'var(--text-secondary)',
                    '&.Mui-focused': {
                      color: '#ef4444',
                    },
                  }}
                >
                  Horario a cancelar
                </InputLabel>
                <Select
                  labelId="noclass-slot-label"
                  id="noclass-slot"
                  value={newNoClassSlot}
                  onChange={(e) => setNewNoClassSlot(e.target.value)}
                  label="Horario a cancelar"
                  sx={{
                    backgroundColor: 'var(--surface-secondary)',
                    borderRadius: '12px',
                    color: 'var(--text-primary)',
                    '& .MuiOutlinedInput-notchedOutline': {
                      borderColor: 'var(--border-primary)',
                      borderRadius: '12px',
                    },
                    '&:hover .MuiOutlinedInput-notchedOutline': {
                      borderColor: '#ef4444',
                    },
                    '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                      borderColor: '#ef4444',
                    },
                    '& .MuiSelect-icon': {
                      color: 'var(--text-secondary)',
                    },
                  }}
                >
                  {validNoClassSlots.map((time) => (
                    <MenuItem key={time} value={time}>
                      {time}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
            {newNoClassScope === 'slot' && newNoClassDate && isSelectedNoClassDateValidDay && validNoClassSlots.length === 0 && (
              <Typography variant="body2" sx={{ color: '#ef4444' }}>
                No hay horarios disponibles para cancelar en ese día.
              </Typography>
            )}
            <TextField
              fullWidth
              id="noclass-reason"
              name="noClassReason"
              label="Motivo (opcional)"
              value={newNoClassReason}
              onChange={(e) => setNewNoClassReason(e.target.value)}
              placeholder="Ej: Feriado nacional"
              InputLabelProps={{
                sx: {
                  color: 'var(--text-secondary)',
                  '&.Mui-focused': {
                    color: '#ef4444',
                  },
                }
              }}
              sx={{
                '& .MuiOutlinedInput-root': {
                  backgroundColor: 'var(--surface-secondary)',
                  borderRadius: '12px',
                  color: 'var(--text-primary)',
                  '& fieldset': {
                    borderColor: 'var(--border-primary)',
                  },
                  '&:hover fieldset': {
                    borderColor: '#ef4444',
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: '#ef4444',
                  },
                }
              }}
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3, gap: 2 }}>
          <Button 
            onClick={handleCloseNoClassDialog}
            startIcon={<Cancel />}
            sx={{ 
              color: 'var(--text-secondary)',
              '&:hover': {
                backgroundColor: 'rgba(128,128,128,0.1)'
              }
            }}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleAddNoClassDate}
            disabled={
              !newNoClassDate ||
              !isSelectedNoClassDateValidDay ||
              (newNoClassScope === 'slot' && (!newNoClassSlot || validNoClassSlots.length === 0)) ||
              isSubmitting
            }
            startIcon={<Save />}
            variant="contained"
            sx={{
              bgcolor: '#ef4444',
              color: '#ffffff',
              fontWeight: 'bold',
              '&:hover': {
                bgcolor: '#dc2626',
                color: '#ffffff'
              },
              '&:disabled': {
                bgcolor: 'var(--border-primary)',
                color: 'var(--text-secondary)'
              }
            }}
          >
            Agregar
          </Button>
        </DialogActions>
      </Dialog>

      {/* Activity Date Dialog */}
      <Dialog
        open={isActivityDialogOpen}
        onClose={handleCloseActivityDialog}
        maxWidth="sm"
        fullWidth
        sx={{
          '& .MuiDialog-paper': {
            backgroundColor: 'var(--surface-primary)',
            border: '1px solid var(--border-primary)',
            borderRadius: '20px',
            boxShadow: 'var(--shadow-strong)'
          }
        }}
      >
        <DialogTitle
          sx={{
            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
            borderBottom: '1px solid var(--border-primary)',
            py: 3
          }}
        >
          <Box className="flex items-center justify-between">
            <Typography variant="h6" sx={{ color: 'white', fontWeight: 'bold' }}>
              Agregar Día de Actividad Adicional
            </Typography>
            <IconButton 
              onClick={handleCloseActivityDialog} 
              sx={{
                color: 'white',
                backgroundColor: 'rgba(255,255,255,0.1)',
                '&:hover': {
                  backgroundColor: 'rgba(255,255,255,0.2)'
                }
              }}
            >
              <Close />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ p: 3, mt: 2 }}>
          <Box className="space-y-4" sx={{ pt: 1 }}>
            <TextField
              fullWidth
              id="activity-date"
              name="activityDate"
              type="date"
              label="Fecha"
              value={newActivityDate}
              onChange={(e) => setNewActivityDate(e.target.value)}
              InputLabelProps={{ 
                shrink: true,
                sx: {
                  color: 'var(--text-secondary)',
                  '&.Mui-focused': {
                    color: '#10b981',
                  },
                }
              }}
              sx={{
                '& .MuiOutlinedInput-root': {
                  backgroundColor: 'var(--surface-secondary)',
                  borderRadius: '12px',
                  color: 'var(--text-primary)',
                  '& fieldset': {
                    borderColor: 'var(--border-primary)',
                  },
                  '&:hover fieldset': {
                    borderColor: '#10b981',
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: '#10b981',
                  },
                },
                '& .MuiInputLabel-root': {
                  backgroundColor: 'var(--surface-primary)',
                  paddingX: '4px',
                }
              }}
            />
            
            <Divider sx={{ my: 2, borderColor: 'var(--border-primary)' }} />
            
            <Typography 
              variant="subtitle1" 
              sx={{ 
                color: 'var(--text-primary)',
                fontWeight: 600,
                mb: 2
              }}
            >
              Agregar Horarios
            </Typography>
            
            <Box className="flex space-x-3">
              <FormControl fullWidth>
                <InputLabel
                  id="activity-time-label"
                  sx={{
                    color: 'var(--text-secondary)',
                    '&.Mui-focused': {
                      color: '#10b981',
                    },
                  }}
                >
                  Seleccionar Hora
                </InputLabel>
                <Select
                  labelId="activity-time-label"
                  id="activity-time"
                  name="activityTime"
                  value={newActivityTime}
                  onChange={(e) => setNewActivityTime(e.target.value)}
                  label="Seleccionar Hora"
                  sx={{
                    backgroundColor: 'var(--surface-secondary)',
                    borderRadius: '12px',
                    color: 'var(--text-primary)',
                    '& .MuiOutlinedInput-notchedOutline': {
                      borderColor: 'var(--border-primary)',
                      borderRadius: '12px',
                    },
                    '&:hover .MuiOutlinedInput-notchedOutline': {
                      borderColor: '#10b981',
                    },
                    '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                      borderColor: '#10b981',
                    },
                    '& .MuiSelect-icon': {
                      color: 'var(--text-secondary)',
                    },
                  }}
                  MenuProps={{
                    PaperProps: {
                      sx: {
                        backgroundColor: 'var(--surface-primary)',
                        border: '1px solid var(--border-primary)',
                        borderRadius: '12px',
                        boxShadow: 'var(--shadow-medium)',
                        maxHeight: '300px',
                        '& .MuiMenuItem-root': {
                          color: 'var(--text-primary)',
                          fontFamily: 'monospace',
                          '&:hover': {
                            backgroundColor: 'var(--surface-secondary)',
                          },
                          '&.Mui-selected': {
                            backgroundColor: '#10b981 !important',
                            color: '#ffffff !important',
                            fontWeight: 'bold',
                            '&:hover': {
                              backgroundColor: '#059669 !important',
                              color: '#ffffff !important',
                            },
                          },
                        },
                      },
                    },
                  }}
                >
                  {Array.from({ length: 15 }, (_, i) => {
                    const hour = i + 6;
                    const timeString = `${hour.toString().padStart(2, '0')}:00`;
                    const isUsed = currentActivityTimeSlots.includes(timeString);
                    return (
                      <MenuItem 
                        key={timeString} 
                        value={timeString}
                        disabled={isUsed}
                        sx={{
                          opacity: isUsed ? 0.5 : 1,
                          fontWeight: isUsed ? 'normal' : 'bold'
                        }}
                      >
                        {timeString}
                      </MenuItem>
                    );
                  })}
                </Select>
              </FormControl>
              <Button
                onClick={handleAddTimeSlot}
                disabled={!newActivityTime}
                variant="contained"
                sx={{
                  bgcolor: '#10b981',
                  color: '#ffffff',
                  fontWeight: 'bold',
                  minWidth: 'auto',
                  px: 3,
                  borderRadius: '12px',
                  height: '56px',
                  '&:hover': { 
                    bgcolor: '#059669',
                    color: '#ffffff'
                  },
                  '&:disabled': {
                    bgcolor: 'var(--border-primary)',
                    color: 'var(--text-secondary)'
                  }
                }}
              >
                <Add />
              </Button>
            </Box>

            {/* Current time slots */}
            <Box>
              <Typography 
                variant="subtitle1" 
                sx={{ 
                  color: 'var(--text-primary)',
                  fontWeight: 600,
                  mb: 2
                }}
              >
                Horarios Configurados
              </Typography>
              <Box sx={{ maxHeight: '200px', overflowY: 'auto' }}>
                {currentActivityTimeSlots.length === 0 ? (
                  <Paper
                    sx={{
                      p: 3,
                      textAlign: 'center',
                      backgroundColor: 'var(--bg-secondary)',
                      border: '1px dashed var(--border-primary)',
                      borderRadius: '12px'
                    }}
                  >
                    <Typography 
                      variant="body2" 
                      sx={{ 
                        color: 'var(--text-secondary)',
                        fontStyle: 'italic'
                      }}
                    >
                      No hay horarios configurados para esta fecha
                    </Typography>
                  </Paper>
                ) : (
                  <TransitionGroup>
                    {currentActivityTimeSlots.map((time) => (
                      <Collapse key={time}>
                        <Paper
                          sx={{
                            p: 2,                                    
                            backgroundColor: 'var(--bg-secondary)',
                            border: '1px solid var(--border-primary)',
                            borderRadius: '12px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            transition: 'all 0.2s ease',
                            '&:hover': {
                              borderColor: '#10b981'
                            },
                            '&:not(:last-of-type)': {
                              mb: 2
                            }
                          }}
                        >
                          <Typography 
                            sx={{ 
                              color: 'var(--text-primary)',
                              fontWeight: 500,
                              fontFamily: 'monospace',
                              fontSize: '1.1rem'
                            }}
                          >
                            {time}
                          </Typography>
                          <IconButton
                            onClick={() => handleRemoveTimeSlot(time)}
                            sx={{
                              color: '#ef4444',
                              '&:hover': {
                                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                transform: 'scale(1.1)'
                              },
                              transition: 'all 0.2s ease'
                            }}
                          >
                            <Delete />
                          </IconButton>
                        </Paper>
                      </Collapse>
                    ))}
                  </TransitionGroup>
                )}
              </Box>
            </Box>
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3, gap: 2 }}>
          <Button 
            onClick={handleCloseActivityDialog}
            startIcon={<Cancel />}
            sx={{ 
              color: 'var(--text-secondary)',
              '&:hover': {
                backgroundColor: 'rgba(128,128,128,0.1)'
              }
            }}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleAddActivityDate}
            disabled={!newActivityDate || currentActivityTimeSlots.length === 0 || isSubmitting}
            startIcon={<Save />}
            variant="contained"
            sx={{
              bgcolor: '#10b981',
              color: '#ffffff',
              fontWeight: 'bold',
              '&:hover': {
                bgcolor: '#059669',
                color: '#ffffff'
              },
              '&:disabled': {
                bgcolor: 'var(--border-primary)',
                color: 'var(--text-secondary)'
              }
            }}
          >
            Agregar
          </Button>
        </DialogActions>
      </Dialog>

      {/* Toast Notification */}
      <ToastNotification
        open={toast.open}
        message={toast.message}
        severity={toast.severity}
        autoHideDuration={toast.autoHideDuration}
        onClose={hideToast}
      />
    </Box>
  );
}

export default SpecialDatesManager;
