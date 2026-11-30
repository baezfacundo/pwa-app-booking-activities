import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  IconButton,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  CircularProgress,
  Alert,
  Divider,
} from '@mui/material';
import { Close, CalendarToday, Add } from '@mui/icons-material';
import type { User, ScheduleItem } from '../interfaces/UserManagementInterfaces';
import type { WeeklySlotsResponse, RosterSlotInfo } from '../interfaces/BookingInterfaces';
import { weeklySlotsService } from '../services/weeklySlotsService';
import { userService } from '../services/userService';
import { consoleLog } from '../helpers/consoleLogger';
import { LogType } from '../helpers/constants';
import { DAY_NAME_BY_ID, type DayId } from '../helpers/dayUtils';
import {
  DIALOG_PAPER_SX,
  DIALOG_TITLE_SX,
  DIALOG_CONTENT_SX,
  DIALOG_ACTIONS_SX,
  PRIMARY_BUTTON_SX,
  FIELD_SX,
  COLOR_ACCENT_BLUE,
} from '../helpers/styleConstants';

// ── Constants ──────────────────────────────────────────────────────────────

const DAY_ORDER = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];



// ── Props ──────────────────────────────────────────────────────────────────

interface Props {
  open: boolean;
  user: User | null;
  onClose: () => void;
  onSaved: (updated: User) => void;
  onError: (msg: string) => void;
}

// ── Component ──────────────────────────────────────────────────────────────

export function UserScheduleDialog({ open, user, onClose, onSaved, onError }: Props) {
  const [schedule, setSchedule] = useState<ScheduleItem[]>([]);
  const [availableSlots, setAvailableSlots] = useState<WeeklySlotsResponse | null>(null);
  const [rosterSlots, setRosterSlots] = useState<RosterSlotInfo[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedDay, setSelectedDay] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

  // Load slot config + roster capacity on open
  useEffect(() => {
    if (!open || !user) return;

    setSchedule(user.defaultSchedule ? [...user.defaultSchedule] : []);
    setSelectedDay('');
    setSelectedTime('');
    setAddError(null);
    setIsLoading(true);

    void Promise.all([weeklySlotsService.getWeeklySlots(), weeklySlotsService.getWeeklyRosterSlots()])
      .then(([slots, roster]) => {
        setAvailableSlots(slots);
        setRosterSlots(roster);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        consoleLog(LogType.ERROR, 'Failed to load slot data', err);
        onError('No se pudieron cargar los datos de turnos');
        setIsLoading(false);
      });
  }, [open, user]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reset time when day changes
  useEffect(() => {
    setSelectedTime('');
    setAddError(null);
  }, [selectedDay]);

  // ── Derived ────────────────────────────────────────────────────────────

  const availableDays = availableSlots
    ? DAY_ORDER.filter((d) => (availableSlots.availableSlots[d]?.length ?? 0) > 0)
    : [];

  const timesForSelectedDay =
    selectedDay && availableSlots ? (availableSlots.availableSlots[selectedDay] ?? []) : [];

  const getRosterInfo = (day: string, time: string): RosterSlotInfo | undefined =>
    rosterSlots.find((s) => s.day === day && s.time === time);

  // ── Handlers ──────────────────────────────────────────────────────────

  const handleAddSlot = () => {
    if (!selectedDay || !selectedTime) return;

    if (schedule.some((s) => s.day === selectedDay && s.time === selectedTime)) {
      setAddError('Este slot ya está asignado al usuario');
      return;
    }

    const info = getRosterInfo(selectedDay, selectedTime);
    if (info && info.capacity > 0 && info.totalUsers >= info.capacity) {
      setAddError(
        `El turno ${DAY_NAME_BY_ID[selectedDay as DayId] ?? selectedDay} ${selectedTime} está lleno (${info.totalUsers}/${info.capacity})`,
      );
      return;
    }

    setAddError(null);
    setSchedule((prev) => [...prev, { day: selectedDay, time: selectedTime }]);
    setSelectedDay('');
    setSelectedTime('');
  };

  const handleRemoveSlot = (index: number) => {
    setSchedule((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (!user) return;
    setIsSaving(true);
    try {
      const updated = await userService.updateUserSchedule(user.id, { defaultSchedule: schedule });
      onSaved(updated);
    } catch (err: unknown) {
      consoleLog(LogType.ERROR, 'Failed to update schedule', err);
      onError('No se pudo actualizar el horario');
    } finally {
      setIsSaving(false);
    }
  };

  // ── Capacity indicator for selected time ──────────────────────────────

  const selectedSlotInfo =
    selectedDay && selectedTime ? getRosterInfo(selectedDay, selectedTime) : undefined;

  const capacityColor = (() => {
    if (!selectedSlotInfo || selectedSlotInfo.capacity === 0) return 'var(--text-secondary)';
    const ratio = selectedSlotInfo.totalUsers / selectedSlotInfo.capacity;
    if (ratio >= 1) return '#f87171';
    if (ratio >= 0.8) return '#f59e0b';
    return '#4ade80';
  })();

  const weeklyLimit = user?.weeklyLimit ?? 0;
  const atWeeklyLimit = weeklyLimit > 0 && schedule.length >= weeklyLimit;

  // ── Render ─────────────────────────────────────────────────────────────

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth sx={DIALOG_PAPER_SX}>
      <DialogTitle sx={DIALOG_TITLE_SX}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 38,
            height: 38,
            borderRadius: '10px',
            backgroundColor: 'rgba(0,0,0,0.25)',
            flexShrink: 0,
          }}
        >
          <CalendarToday sx={{ color: 'white', fontSize: 22 }} />
        </Box>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h6" sx={{ color: 'white', fontWeight: 'bold', lineHeight: 1.2 }}>
            Horario Semanal
          </Typography>
          {user && (
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)', fontWeight: 'bold' }}>
              {user.firstName} {user.lastName}
            </Typography>
          )}
        </Box>
        <IconButton onClick={onClose} size="small" sx={{ color: 'white' }}>
          <Close />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={DIALOG_CONTENT_SX}>
        {isLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
            <CircularProgress sx={{ color: COLOR_ACCENT_BLUE }} />
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, mt: 1 }}>
            {/* Current schedule chips */}
            <Box>
              <Typography variant="body2" sx={{ color: 'var(--text-secondary)', mb: 1.5, fontWeight: 600 }}>
                Turnos asignados
              </Typography>

              {schedule.length === 0 ? (
                <Typography variant="body2" sx={{ color: 'var(--text-disabled)', fontStyle: 'italic' }}>
                  Sin turnos asignados
                </Typography>
              ) : (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  {schedule.map((item, idx) => {
                    const info = getRosterInfo(item.day, item.time);
                    return (
                      <Chip
                        key={`${item.day}|${item.time}-${idx}`}
                        label={
                          <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <span>
                              {DAY_NAME_BY_ID[item.day as DayId] ?? item.day} {item.time}
                            </span>
                            {info && (
                              <Box
                                component="span"
                                sx={{ fontSize: '0.68rem', opacity: 0.75 }}
                              >
                                ({info.totalUsers}/{info.capacity})
                              </Box>
                            )}
                          </Box>
                        }
                        onDelete={() => handleRemoveSlot(idx)}
                        size="small"
                        sx={{
                          backgroundColor: 'rgba(96,165,250,0.15)',
                          color: COLOR_ACCENT_BLUE,
                          border: '1px solid rgba(96,165,250,0.3)',
                          '& .MuiChip-deleteIcon': {
                            color: COLOR_ACCENT_BLUE,
                            '&:hover': { color: '#93c5fd' },
                          },
                        }}
                      />
                    );
                  })}
                </Box>
              )}
            </Box>

            <Divider sx={{ borderColor: 'var(--border-primary)' }} />

            {/* Add new slot */}
            <Box>
              <Typography variant="body2" sx={{ color: 'var(--text-secondary)', mb: 1.5, fontWeight: 600 }}>
                Agregar turno
              </Typography>

              {atWeeklyLimit && (
                <Alert
                  severity="warning"
                  sx={{ mb: 1.5, borderRadius: '10px', fontSize: '0.8rem', py: 0.5 }}
                >
                  Este usuario alcanzó el límite de {weeklyLimit} turno{weeklyLimit === 1 ? '' : 's'} semanales
                </Alert>
              )}

              <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
                <FormControl size="small" sx={{ minWidth: 140, ...FIELD_SX }}>
                  <InputLabel>Día</InputLabel>
                  <Select
                    label="Día"
                    value={selectedDay}
                    onChange={(e) => setSelectedDay(e.target.value)}
                    sx={{ color: 'var(--text-primary)' }}
                  >
                    {availableDays.map((d) => (
                      <MenuItem key={d} value={d}>
                        {DAY_NAME_BY_ID[d as DayId] ?? d}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <FormControl size="small" sx={{ minWidth: 130, ...FIELD_SX }} disabled={!selectedDay}>
                  <InputLabel>Hora</InputLabel>
                  <Select
                    label="Hora"
                    value={selectedTime}
                    onChange={(e) => setSelectedTime(e.target.value)}
                    sx={{ color: 'var(--text-primary)' }}
                  >
                    {timesForSelectedDay.map((t) => {
                      const info = getRosterInfo(selectedDay, t);
                      const full = info ? info.capacity > 0 && info.totalUsers >= info.capacity : false;
                      return (
                        <MenuItem key={t} value={t}>
                          <Box
                            sx={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              width: '100%',
                              gap: 1,
                            }}
                          >
                            <span>{t}</span>
                            {info && (
                              <Chip
                                label={`${info.totalUsers}/${info.capacity}`}
                                size="small"
                                sx={{
                                  height: 18,
                                  fontSize: '0.65rem',
                                  backgroundColor: full
                                    ? 'rgba(248,113,113,0.2)'
                                    : 'rgba(74,222,128,0.15)',
                                  color: full ? '#f87171' : '#4ade80',
                                  '& .MuiChip-label': { px: 0.75 },
                                }}
                              />
                            )}
                          </Box>
                        </MenuItem>
                      );
                    })}
                  </Select>
                </FormControl>

                <Button
                  variant="contained"
                  size="small"
                  startIcon={<Add />}
                  onClick={handleAddSlot}
                  disabled={atWeeklyLimit || !selectedDay || !selectedTime}
                  sx={{
                    ...PRIMARY_BUTTON_SX,
                    height: 40,
                    '&.Mui-disabled': { opacity: 0.45 },
                  }}
                >
                  Agregar
                </Button>
              </Box>

              {/* Capacity hint for selected slot */}
              {selectedSlotInfo && !addError && (
                <Typography variant="caption" sx={{ color: capacityColor, mt: 1, display: 'block' }}>
                  {selectedSlotInfo.totalUsers} de {selectedSlotInfo.capacity} inscriptos en este turno
                </Typography>
              )}

              {addError && (
                <Alert severity="error" sx={{ mt: 1.5, borderRadius: '10px', fontSize: '0.8rem', py: 0.5 }}>
                  {addError}
                </Alert>
              )}
            </Box>
          </Box>
        )}
      </DialogContent>

      <DialogActions sx={DIALOG_ACTIONS_SX}>
        <Button
          onClick={onClose}
          variant="outlined"
          sx={{
            color: 'var(--text-secondary)',
            borderColor: 'var(--border-primary)',
            textTransform: 'none',
            borderRadius: '10px',
          }}
        >
          Cancelar
        </Button>
        <Button
          onClick={() => void handleSave()}
          variant="contained"
          disabled={isSaving || isLoading}
          startIcon={isSaving ? <CircularProgress size={16} /> : undefined}
          sx={PRIMARY_BUTTON_SX}
        >
          {isSaving ? 'Guardando...' : 'Guardar'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
