import { useState, useEffect } from 'react';
import {
  Avatar,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { Edit, Close, Clear, Visibility, VisibilityOff, Autorenew } from '@mui/icons-material';
import type { User, UserRole, UpdateUserProfileRequest } from '../interfaces/UserManagementInterfaces';
import { userService } from '../services/userService';
import { LogType } from '../helpers/constants';
import { consoleLog } from '../helpers/consoleLogger';
import { generateMagicPassword } from '../helpers/passwordUtils';
import { getInitials } from '../helpers/userUtils';
import {
  DIALOG_PAPER_SX,
  DIALOG_TITLE_SX,
  FIELD_SX,
  PRIMARY_BUTTON_SX,
} from '../helpers/styleConstants';

// ── Types ──────────────────────────────────────────────────────────────────

interface EditFormData {
  firstName: string;
  lastName: string;
  birthDate: string;
  avatarUrl: string;
  weeklyLimit: number | '';
  role: UserRole;
  newPassword: string;
}

const EMPTY_FORM: EditFormData = {
  firstName: '',
  lastName: '',
  birthDate: '',
  avatarUrl: '',
  weeklyLimit: '',
  role: 'member',
  newPassword: '',
};

export interface UserEditDialogProps {
  open: boolean;
  user: User | null;
  onClose: () => void;
  onSaved: (updatedUser: User) => void;
  onError: (message: string) => void;
}

// ── Component ──────────────────────────────────────────────────────────────

export function UserEditDialog({ open, user, onClose, onSaved, onError }: UserEditDialogProps) {
  const [form, setForm] = useState<EditFormData>(EMPTY_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleGeneratePassword = () => {
    setForm((f) => ({ ...f, newPassword: generateMagicPassword() }));
    setShowPassword(true);
  };

  useEffect(() => {
    if (user && open) {
      setForm({
        firstName: user.firstName,
        lastName: user.lastName,
        birthDate: user.birthDate ?? '',
        avatarUrl: user.avatarUrl ?? '',
        weeklyLimit: user.weeklyLimit ?? '',
        role: user.role,
        newPassword: '',
      });
      setShowPassword(false);
    }
  }, [user, open]);

  const handleClose = () => {
    setForm(EMPTY_FORM);
    setShowPassword(false);
    onClose();
  };

  const handleSave = async () => {
    if (!user) return;

    const payload: UpdateUserProfileRequest = {};
    if (form.firstName) payload.firstName = form.firstName;
    if (form.lastName) payload.lastName = form.lastName;
    if (form.birthDate) payload.birthDate = form.birthDate;
    if (form.avatarUrl !== undefined) payload.avatarUrl = form.avatarUrl;
    if (form.weeklyLimit !== '') {
      const limit = Number(form.weeklyLimit);
      if (!Number.isInteger(limit) || limit < 0 || limit > 100) {
        onError('El límite semanal debe ser un número entero entre 0 y 100');
        return;
      }
      payload.weeklyLimit = limit;
    }
    if (form.role) payload.role = form.role;

    setIsSaving(true);
    try {
      const updated = await userService.updateUserProfile(user.id, payload);
      if (form.newPassword) {
        await userService.changeUserPassword(user.id, { currentPassword: '', newPassword: form.newPassword });
      }
      onSaved(updated);
      handleClose();
    } catch (error) {
      consoleLog(LogType.ERROR, 'Failed to update user', error);
      onError('No se pudo actualizar el usuario');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth sx={DIALOG_PAPER_SX}>
      <DialogTitle sx={DIALOG_TITLE_SX}>
        <Edit sx={{ color: 'white', fontSize: 26 }} />
        <Typography variant="h6" sx={{ color: 'white', fontWeight: 'bold' }}>
          Editar Usuario
        </Typography>
        <IconButton onClick={handleClose} size="small" sx={{ color: 'white', ml: 'auto' }}>
          <Close />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ px: 3, pt: 3, pb: 1 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, mt: 2 }}>
          {/* Avatar preview */}
          <Box sx={{ display: 'flex', justifyContent: 'center' }}>
            <Box sx={{ position: 'relative', display: 'inline-flex' }}>
              <Avatar
                src={form.avatarUrl || undefined}
                sx={{
                  width: 72,
                  height: 72,
                  bgcolor: '#60a5fa',
                  fontSize: '1.5rem',
                  fontWeight: 700,
                  border: '2px solid var(--border-primary)',
                }}
              >
                {user ? getInitials(
                  form.firstName || user.firstName,
                  form.lastName || user.lastName,
                ) : ''}
              </Avatar>
              {form.avatarUrl && (
                <Tooltip title="Quitar avatar">
                  <IconButton
                    size="small"
                    onClick={() => setForm((f) => ({ ...f, avatarUrl: '' }))}
                    sx={{
                      position: 'absolute',
                      top: -4,
                      right: -4,
                      width: 16,
                      height: 16,
                      backgroundColor: '#ef4444',
                      color: '#fff',
                      border: '2px solid var(--surface-primary)',
                      '&:hover': { backgroundColor: '#dc2626' },
                    }}
                  >
                    <Clear sx={{ fontSize: 9 }} />
                  </IconButton>
                </Tooltip>
              )}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField
              fullWidth
              label="Nombre *"
              value={form.firstName}
              onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
              sx={FIELD_SX}
            />
            <TextField
              fullWidth
              label="Apellido *"
              value={form.lastName}
              onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
              sx={FIELD_SX}
            />
          </Box>          

          <TextField
            fullWidth
            label="Límite semanal"
            type="number"
            value={form.weeklyLimit}
            onChange={(e) => setForm((f) => ({ ...f, weeklyLimit: e.target.value === '' ? '' : Number(e.target.value) }))}
            inputProps={{ min: 0, max: 100 }}
            sx={FIELD_SX}
          />

          <FormControl fullWidth sx={FIELD_SX}>
            <InputLabel id="edit-role-label">Rol</InputLabel>
            <Select
              label="Rol"
              value={form.role}
              onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as UserRole }))}
              sx={{ color: 'var(--text-primary)' }}
            >
              <MenuItem value="member">Miembro</MenuItem>
              <MenuItem value="admin">Admin</MenuItem>
            </Select>
          </FormControl>

          <TextField
            fullWidth
            label="Nueva contraseña (opcional)"
            type={showPassword ? 'text' : 'password'}
            value={form.newPassword}
            onChange={(e) => setForm((f) => ({ ...f, newPassword: e.target.value }))}
            placeholder="Dejar vacío para no cambiar"
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <Tooltip title="Generar contraseña (Magic + 4 números)">
                    <IconButton
                      size="small"
                      onClick={handleGeneratePassword}
                      sx={{ color: 'var(--text-secondary)' }}
                      aria-label="Generar contraseña"
                    >
                      <Autorenew fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <IconButton
                    size="small"
                    onClick={() => setShowPassword((v) => !v)}
                    sx={{ color: 'var(--text-secondary)' }}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
            sx={FIELD_SX}
          />

        <TextField
            fullWidth
            label="Fecha de nacimiento (opcional)"
            type="date"
            value={form.birthDate}
            onChange={(e) => setForm((f) => ({ ...f, birthDate: e.target.value }))}
            InputLabelProps={{ shrink: true }}
            sx={FIELD_SX}
          />
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2.5, gap: 1.5 }}>
        <Button
          onClick={handleClose}
          variant="outlined"
          sx={{ color: 'var(--text-secondary)', borderColor: 'var(--border-primary)', textTransform: 'none', borderRadius: '10px' }}
        >
          Cancelar
        </Button>
        <Button
          onClick={() => void handleSave()}
          variant="contained"
          disabled={isSaving}
          startIcon={isSaving ? <CircularProgress size={16} /> : undefined}
          sx={PRIMARY_BUTTON_SX}
        >
          {isSaving ? 'Guardando...' : 'Guardar Cambios'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
