import { useState, useEffect, useCallback } from 'react';
import { LogType } from '../helpers/constants';
import { DAYS_OF_WEEK } from '../helpers/dayUtils';
import {
  buildAvailableSlots,
  buildClassDaysFromAvailableSlots,
  buildTimeSlotsFromAvailableSlots,
} from '../helpers/weeklySlots';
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
  Chip,
  IconButton,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  Paper,
  Collapse
} from '@mui/material';
import { TransitionGroup } from 'react-transition-group';
import {
  Add,
  Edit,
  Delete,
  CalendarMonth,
  Save,
  Cancel,
  Close
} from '@mui/icons-material';
import PageHeroHeader, { PageHeroIcon } from '../components/PageHeroHeader';
import type { ClassDay, AdminTimeSlot } from '../interfaces/AdminInterfaces';
import SpecialDatesManager from '../components/SpecialDatesManager';
import AppPageScaffold from '../components/AppPageScaffold';
import { BackToAdminButton } from '../components/BackToAdminButton';
import { useToastNotification } from '../hooks/useToastNotification';
import { weeklySlotsService } from '../services/weeklySlotsService';

// Rename the interface to avoid conflicts
type TimeSlot = AdminTimeSlot;

function ScheduleManagementPage() {
  const [classDays, setClassDays] = useState<ClassDay[]>([]);
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDayDialogOpen, setIsDayDialogOpen] = useState(false);
  const [editingDay, setEditingDay] = useState<ClassDay | null>(null);
  const [newDayId, setNewDayId] = useState('');
  const [newTime, setNewTime] = useState('');
  const { toast, showError, showSuccess, hideToast } = useToastNotification();

  const loadData = useCallback(async () => {
    setIsLoading(true);

    try {
      const weeklySlots = await weeklySlotsService.getWeeklySlots();
      setClassDays(buildClassDaysFromAvailableSlots(weeklySlots.availableSlots));
      setTimeSlots(buildTimeSlotsFromAvailableSlots(weeklySlots.availableSlots));
    } catch (error) {
      consoleLog(LogType.ERROR, 'Failed to load weekly slots settings', error);
      showError('No se pudieron cargar los horarios configurados');
    } finally {
      setIsLoading(false);
    }
  }, [showError]);

  // Load initial data
  useEffect(() => {
    void loadData();
  }, [loadData]);

  const persistSchedule = async (days: ClassDay[], times: TimeSlot[]) => {
    setIsSaving(true);

    try {
      const availableSlots = buildAvailableSlots(days, times);
      const persistedSettings = await weeklySlotsService.updateWeeklySlots(availableSlots);
      setClassDays(buildClassDaysFromAvailableSlots(persistedSettings.availableSlots));
      setTimeSlots(buildTimeSlotsFromAvailableSlots(persistedSettings.availableSlots));
      return true;
    } catch (error) {
      consoleLog(LogType.ERROR, 'Failed to persist weekly slots settings', error);
      showError('No se pudieron guardar los cambios de horarios');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  // Day management functions
  const handleAddDay = async () => {
    if (!newDayId) return;

    const dayName = DAYS_OF_WEEK.find(d => d.id === newDayId)?.name || '';
    const dayExists = classDays.some(d => d.id === newDayId);
    
    if (dayExists) {
      showError('Este día ya está configurado');
      return;
    }

    const newDay: ClassDay = {
      id: newDayId,
      name: dayName,
      enabled: true
    };

    const updatedDays = [...classDays, newDay];

    const saved = await persistSchedule(updatedDays, timeSlots);

    if (saved) {
      setNewDayId('');
      setIsDayDialogOpen(false);
      showSuccess('Día agregado correctamente');
    }
  };

  const handleEditDay = (day: ClassDay) => {
    setEditingDay(day);
    setIsDayDialogOpen(true);
  };

  const handleUpdateDay = async () => {
    if (!editingDay) return;

    const updatedDays = classDays.map(d =>
      d.id === editingDay.id ? editingDay : d
    );

    const saved = await persistSchedule(updatedDays, timeSlots);

    if (saved) {
      setEditingDay(null);
      setIsDayDialogOpen(false);
      showSuccess('Día actualizado correctamente');
    }
  };

  const handleDeleteDay = async (dayId: string) => {
    const updatedDays = classDays.filter(d => d.id !== dayId);
    const updatedTimes = timeSlots.filter(t => t.day !== dayId);

    const saved = await persistSchedule(updatedDays, updatedTimes);

    if (saved) {
      showSuccess('Día eliminado correctamente');
    }
  };

  // Time management functions for current day
  const handleAddTimeToDay = async () => {
    if (!newTime || !editingDay) return;

    const timeExists = timeSlots.some(t => t.time === newTime && t.day === editingDay.id);
    
    if (timeExists) {
      showError('Este horario ya existe para este día');
      return;
    }

    const newTimeSlot: TimeSlot = {
      id: Date.now().toString(),
      time: newTime,
      day: editingDay.id,
      enabled: true
    };

    const updatedTimes = [...timeSlots, newTimeSlot];

    const saved = await persistSchedule(classDays, updatedTimes);

    if (saved) {
      setNewTime('');
    }
  };

  const handleDeleteTime = async (timeId: string) => {
    const updatedTimes = timeSlots.filter(t => t.id !== timeId);

    const saved = await persistSchedule(classDays, updatedTimes);

    if (!saved) {
      return;
    }
  };

  const getTimesForDay = (dayId: string) => {
    return timeSlots.filter(t => t.day === dayId && t.enabled);
  };

  const handleCloseDialog = () => {
    setIsDayDialogOpen(false);
    setEditingDay(null);
    setNewDayId('');
    setNewTime('');
  };

  return (
    <AppPageScaffold
      topContent={<BackToAdminButton />}
      cardSx={{ borderRadius: '24px', padding: { xs: '24px 0', sm: 3 } }}
      toast={toast}
      onToastClose={hideToast}
    >


        <PageHeroHeader
          hero={(
            <PageHeroIcon
              sx={{
                bgcolor: 'var(--surface-primary)',
                border: '2px solid var(--border-accent)',
                boxShadow: 'var(--shadow-medium)',
              }}
            >
              <CalendarMonth sx={{ fontSize: { xs: 32, sm: 36, lg: 34 }, color: 'var(--accent-primary)' }} />
            </PageHeroIcon>
          )}
          title="Gestión de Horarios"
          subtitle="Configura los días y horarios disponibles para las clases"
          subtitleSx={{ maxWidth: '600px' }}
        />

        {/* Main Content */}
        <Grid container spacing={{ xs: 2, sm: 3 }} justifyContent="center">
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
                avatar={<CalendarMonth sx={{ color: 'var(--accent-primary)', fontSize: { xs: 28, sm: 32 } }} />}
                title={
                  <Typography 
                    variant="h5" 
                    sx={{ 
                      color: 'var(--text-primary)', 
                      fontWeight: 'bold',
                      fontSize: { xs: '1.25rem', sm: '1.5rem' }
                    }}
                  >
                    Días de Clases
                  </Typography>
                }
                action={
                  <Button
                    onClick={() => setIsDayDialogOpen(true)}
                    variant="contained"
                    startIcon={<Add />}
                    sx={{
                      bgcolor: 'var(--accent-primary)',
                      color: '#ffffff',
                      fontWeight: 'bold',
                      borderRadius: '12px',
                      px: { xs: 2, sm: 3 },
                      py: 1,
                      fontSize: { xs: '0.8rem', sm: '0.9rem' },
                      '&:hover': {
                        bgcolor: 'var(--accent-secondary)',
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
                      Agregar Día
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
                      Cargando horarios configurados...
                    </Typography>
                  </Paper>
                ) : classDays.length === 0 ? (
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
                    <CalendarMonth sx={{ fontSize: 48, color: 'var(--text-secondary)', mb: 2 }} />
                    <Typography 
                      variant="h6" 
                      sx={{ 
                        color: 'var(--text-secondary)',
                        mb: 1,
                        fontWeight: 600
                      }}
                    >
                      No hay días configurados
                    </Typography>
                    <Typography 
                      variant="body2" 
                      sx={{ 
                        color: 'var(--text-secondary)',
                        mb: 3,
                        opacity: 0.8
                      }}
                    >
                      Agrega tu primer día de clases para comenzar
                    </Typography>
                    <Button 
                      startIcon={<Add />}
                      onClick={() => setIsDayDialogOpen(true)}
                      variant="contained"
                      sx={{
                        bgcolor: 'var(--accent-primary)',
                        color: '#ffffff',
                        fontWeight: 'bold',
                        borderRadius: '12px',
                        px: 4,
                        py: 1.5,
                        '&:hover': {
                          bgcolor: 'var(--accent-secondary)',
                          color: '#ffffff'
                        }
                      }}
                    >
                      Agregar primer día
                    </Button>
                  </Paper>
                ) : (
                  <div className="space-y-4">
                    {classDays.map((day) => (
                      <Paper
                        key={day.id}
                        sx={{
                          p: { xs: 2, sm: 3 },
                          backgroundColor: 'var(--bg-secondary)',
                          border: '1px solid var(--border-primary)',
                          borderRadius: '16px',
                          transition: 'all 0.3s ease',
                          '&:hover': {
                            borderColor: 'var(--border-accent)',
                            boxShadow: 'var(--shadow-medium)',
                            transform: 'translateY(-2px)'
                          }
                        }}
                      >
                        <Box>
                          <Box sx={{ 
                            display: 'flex', 
                            flexDirection: 'row',
                            alignItems: 'center', 
                            justifyContent: 'space-between',
                            mb: 1,
                            gap: 1
                          }}>
                            <Chip
                              label={day.name}
                              sx={{
                                bgcolor: 'var(--accent-primary)',
                                color: '#ffffff',
                                fontWeight: 'bold',
                                fontSize: { xs: '0.75rem', sm: '0.875rem' },
                                px: 1
                              }}
                            />
                            <Box sx={{ 
                              display: 'flex', 
                              gap: { xs: 0.5, sm: 1 }
                            }}>
                              <IconButton
                                size={"small"}
                                onClick={() => handleEditDay(day)}
                                sx={{
                                  color: 'var(--accent-primary)',
                                  padding: { xs: '4px', sm: '8px' },
                                  '&:hover': {
                                    backgroundColor: 'rgba(42,77,122,0.1)',
                                    transform: 'scale(1.1)'
                                  },
                                  transition: 'all 0.2s ease'
                                }}
                              >
                                <Edit fontSize="small" />
                              </IconButton>
                              <IconButton
                                size={"small"}
                                onClick={() => handleDeleteDay(day.id)}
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
                          </Box>
                          <Typography 
                            variant="body2" 
                            sx={{ 
                              color: 'var(--text-secondary)',
                              fontWeight: 500,
                              fontSize: { xs: '0.8rem', sm: '0.875rem' },
                              mb: { xs: 1.5, sm: 2 }
                            }}
                          >
                            {getTimesForDay(day.id).length} horarios configurados
                          </Typography>
                        </Box>

                        {/* Time slots for this day */}
                        <Box>
                          <Typography 
                            variant="body2" 
                            sx={{ 
                              color: 'var(--text-secondary)',
                              mb: { xs: 1, sm: 1.5 },
                              fontWeight: 600,
                              fontSize: { xs: '0.8rem', sm: '0.875rem' }
                            }}
                          >
                            Horarios disponibles:
                          </Typography>
                          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 0.5, sm: 1 } }}>
                            {getTimesForDay(day.id).length === 0 ? (
                              <Typography 
                                variant="caption" 
                                sx={{ 
                                  color: 'var(--text-secondary)', 
                                  fontStyle: 'italic',
                                  opacity: 0.8,
                                  fontSize: { xs: '0.7rem', sm: '0.75rem' }
                                }}
                              >
                                Sin horarios configurados - haz clic en editar para agregar horarios
                              </Typography>
                            ) : (
                              getTimesForDay(day.id).map((time) => (
                                <Chip
                                  key={time.id}
                                  label={time.time}
                                  size="small"
                                  variant="outlined"
                                  sx={{
                                    borderColor: 'var(--border-accent)',
                                    color: 'var(--text-primary)',
                                    fontFamily: 'monospace',
                                    fontWeight: 500,
                                    fontSize: { xs: '0.7rem', sm: '0.75rem' },
                                    height: { xs: 24, sm: 28 }
                                  }}
                                />
                              ))
                            )}
                          </Box>
                        </Box>
                      </Paper>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </Grid>
        </Grid>        

        {/* Special Dates Manager Component */}
        {classDays.length > 0 && timeSlots.length > 0 ? (
          <SpecialDatesManager classDays={classDays} timeSlots={timeSlots} />
        ) : (
          <Grid container spacing={{ xs: 2, sm: 3 }} justifyContent="center">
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
                  title="Fechas Especiales"
                  avatar={<CalendarMonth sx={{ color: 'var(--accent-primary)' }} />}
                />
                <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                  <Typography variant="body2" sx={{ color: 'var(--text-secondary)' }}>
                    Configura o carga primero los días y horarios de clase para administrar fechas especiales.
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        )}

        {/* Day Dialog */}
        <Dialog
          open={isDayDialogOpen}
          onClose={handleCloseDialog}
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
            background: 'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
            borderBottom: '1px solid var(--border-primary)',
            py: 3
          }}
        >
          <Box className="flex items-center justify-between">
            <Typography variant="h6" sx={{ color: 'white', fontWeight: 'bold' }}>
              {editingDay ? 'Editar Día de Clase' : 'Agregar Día de Clase'}
            </Typography>
            <IconButton 
              onClick={handleCloseDialog} 
              sx={{
                color: 'white',
                backgroundColor: 'var(--overlay-light)',
                '&:hover': {
                  backgroundColor: 'var(--overlay-light-hover)'
                }
              }}
            >
              <Close />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ p: 3 }}>
          {editingDay ? (
            <Box className="space-y-6">
              {/* Header Section with improved styling */}
              <Paper
                sx={{
                  p: 3,
                  backgroundColor: 'var(--bg-primary)',
                  border: '1px solid var(--border-primary)',
                  borderRadius: '16px',
                  mb: 3,
                  mt: 2
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                  <CalendarMonth sx={{ color: 'var(--accent-primary)', fontSize: '2rem' }} />
                  <Box>
                    <Typography 
                      variant="h5"
                      sx={{ 
                        color: 'var(--text-primary)',
                        fontWeight: 600,
                        mb: 0.5
                      }}
                    >
                      {editingDay.name}
                    </Typography>
                    <Typography 
                      variant="body1" 
                      sx={{ 
                        color: 'var(--text-secondary)',
                        fontWeight: 500
                      }}
                    >
                      Gestiona los horarios para este día
                    </Typography>
                  </Box>
                </Box>
              </Paper>

              {/* Add new time */}
              <Box>
                <Typography 
                  variant="subtitle1" 
                  sx={{ 
                    color: 'var(--text-primary)',
                    fontWeight: 600,
                    mb: 2
                  }}
                >
                  Agregar Horario
                </Typography>
                <Box className="flex space-x-3">
                  <FormControl fullWidth>
                    <InputLabel
                      id="schedule-time-label"
                      sx={{
                        color: 'var(--text-secondary)',
                        '&.Mui-focused': {
                          color: 'var(--accent-primary)',
                        },
                      }}
                    >
                      Seleccionar Hora
                    </InputLabel>
                    <Select
                      labelId="schedule-time-label"
                      id="schedule-time"
                      name="time"
                      value={newTime}
                      onChange={(e) => setNewTime(e.target.value)}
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
                          borderColor: 'var(--accent-primary)',
                        },
                        '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                          borderColor: 'var(--accent-primary)',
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
                                backgroundColor: 'var(--accent-primary) !important',
                                color: '#ffffff !important',
                                fontWeight: 'bold',
                                '&:hover': {
                                  backgroundColor: 'var(--accent-secondary) !important',
                                  color: '#ffffff !important',
                                },
                              },
                            },
                          },
                        },
                      }}
                    >
                      {Array.from({ length: 15 }, (_, i) => {
                        const hour = i + 6; // 6:00 to 20:00 (6 AM to 8 PM)
                        const timeString = `${hour.toString().padStart(2, '0')}:00`;
                        const isUsed = timeSlots.some(t => t.time === timeString && t.day === editingDay.id);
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
                    onClick={handleAddTimeToDay}
                    disabled={!newTime || isSaving}
                    variant="contained"
                    sx={{
                      bgcolor: 'var(--accent-primary)',
                      color: '#ffffff',
                      fontWeight: 'bold',
                      minWidth: 'auto',
                      px: 3,
                      borderRadius: '12px',
                      height: '56px',
                      '&:hover': { 
                        bgcolor: 'var(--accent-secondary)',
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
              </Box>

              {/* Existing times */}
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
                  {getTimesForDay(editingDay.id).length === 0 ? (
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
                        No hay horarios configurados para este día
                      </Typography>
                    </Paper>
                  ) : (
                    <TransitionGroup>
                      {getTimesForDay(editingDay.id).map((time) => (
                        <Collapse key={time.id} sx={{ '&:not(:last-child)': { mb: 1 } }}>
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
                                borderColor: 'var(--border-accent)'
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
                              {time.time}
                            </Typography>
                            <IconButton
                              onClick={() => handleDeleteTime(time.id)}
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
          ) : (
            <FormControl fullWidth sx={{ mt: 2 }}>
              <InputLabel
                id="schedule-day-label"
                sx={{
                  color: 'var(--text-secondary)',
                  '&.Mui-focused': {
                    color: 'var(--accent-primary)',
                  },
                }}
              >
                Seleccionar Día
              </InputLabel>
              <Select
                labelId="schedule-day-label"
                id="schedule-day"
                name="day"
                value={newDayId}
                label="Seleccionar Día"
                onChange={(e) => setNewDayId(e.target.value)}
                sx={{
                  backgroundColor: 'var(--surface-secondary)',
                  borderRadius: '12px',
                  color: 'var(--text-primary)',
                  '& .MuiOutlinedInput-notchedOutline': {
                    borderColor: 'var(--border-primary)',
                    borderRadius: '12px',
                  },
                  '&:hover .MuiOutlinedInput-notchedOutline': {
                    borderColor: 'var(--accent-primary)',
                  },
                  '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                    borderColor: 'var(--accent-primary)',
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
                      '& .MuiMenuItem-root': {
                        color: 'var(--text-primary)',
                        '&:hover': {
                          backgroundColor: 'var(--surface-secondary)',
                        },
                        '&.Mui-selected': {
                          backgroundColor: 'var(--accent-primary) !important',
                          color: '#ffffff !important',
                          fontWeight: 'bold',
                          '&:hover': {
                            backgroundColor: 'var(--accent-secondary) !important',
                            color: '#ffffff !important',
                          },
                        },
                      },
                    },
                  },
                }}
              >
                {DAYS_OF_WEEK
                  .filter(day => !classDays.some(cd => cd.id === day.id))
                  .map((day) => (
                    <MenuItem key={day.id} value={day.id}>
                      {day.name}
                    </MenuItem>
                  ))}
              </Select>
            </FormControl>
          )}
        </DialogContent>

        <DialogActions sx={{ p: 3, gap: 2 }}>
          <Button 
            onClick={handleCloseDialog}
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
            onClick={editingDay ? handleUpdateDay : handleAddDay}
            disabled={(!editingDay && !newDayId) || isSaving}
            startIcon={<Save />}
            variant="contained"
            sx={{
              bgcolor: 'var(--accent-primary)',
              color: '#ffffff',
              fontWeight: 'bold',
              '&:hover': {
                bgcolor: 'var(--accent-secondary)',
                color: '#ffffff'
              },
              '&:disabled': {
                bgcolor: 'var(--border-primary)',
                color: 'var(--text-secondary)'
              }
            }}
          >
            {editingDay ? 'Actualizar' : 'Agregar'}
          </Button>
        </DialogActions>
      </Dialog>

    </AppPageScaffold>
  );
}

export default ScheduleManagementPage;