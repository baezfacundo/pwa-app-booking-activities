import { useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material';
import { Delete, PersonAdd, PersonOff } from '@mui/icons-material';
import type { User } from '../interfaces/UserManagementInterfaces';
import { userService } from '../services/userService';
import { LogType } from '../helpers/constants';
import { consoleLog } from '../helpers/consoleLogger';
import { getInitials } from '../helpers/userUtils';
import { DIALOG_PAPER_SX, BORDER_PRIMARY_REM } from '../helpers/styleConstants';

// ── Types ──────────────────────────────────────────────────────────────────

export type ConfirmVariant = 'delete' | 'deactivate' | 'reactivate';

export interface UserConfirmDialogProps {
  open: boolean;
  user: User | null;
  variant: ConfirmVariant;
  onClose: () => void;
  onConfirmed: (result?: User) => void;
  onError: (message: string) => void;
}

// ── Variant config ─────────────────────────────────────────────────────────

const VARIANT_CONFIG = {
  delete: {
    title: 'Eliminar Usuario',
    gradient: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
    icon: <Delete sx={{ color: 'white', fontSize: 26 }} />,
    avatarColor: '#ef4444',
    warningBg: 'rgba(239,68,68,0.08)',
    warningBorder: 'rgba(239,68,68,0.3)',
    warningText: 'Se eliminarán permanentemente todos sus datos.',
    warningCaption: 'Esta acción no se puede deshacer.',
    confirmLabel: 'Eliminar',
    loadingLabel: 'Eliminando...',
    confirmBg: '#ef4444',
    confirmHover: '#dc2626',
    confirmTextColor: '#fff',
    errorMessage: 'No se pudo eliminar el usuario',
  },
  deactivate: {
    title: 'Deshabilitar Usuario',
    gradient: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
    icon: <PersonOff sx={{ color: 'white', fontSize: 26 }} />,
    avatarColor: '#f59e0b',
    warningBg: 'rgba(245,158,11,0.1)',
    warningBorder: 'rgba(245,158,11,0.3)',
    warningText: 'El usuario perderá acceso inmediatamente y no podrá iniciar sesión.',
    warningCaption: null,
    confirmLabel: 'Deshabilitar',
    loadingLabel: 'Procesando...',
    confirmBg: '#f59e0b',
    confirmHover: '#d97706',
    confirmTextColor: '#000',
    errorMessage: 'No se pudo cambiar el estado del usuario',
  },
  reactivate: {
    title: 'Habilitar Usuario',
    gradient: 'linear-gradient(135deg, #4ade80 0%, #16a34a 100%)',
    icon: <PersonAdd sx={{ color: 'white', fontSize: 26 }} />,
    avatarColor: '#4ade80',
    warningBg: 'rgba(74,222,128,0.1)',
    warningBorder: 'rgba(74,222,128,0.3)',
    warningText: 'El usuario recuperará acceso y podrá iniciar sesión nuevamente.',
    warningCaption: null,
    confirmLabel: 'Habilitar',
    loadingLabel: 'Procesando...',
    confirmBg: '#4ade80',
    confirmHover: '#16a34a',
    confirmTextColor: '#000',
    errorMessage: 'No se pudo cambiar el estado del usuario',
  },
} as const;

// ── Styles ─────────────────────────────────────────────────────────────────

const dialogTitleBaseSx = {
  borderBottom: BORDER_PRIMARY_REM,
  py: 2.5,
  display: 'flex',
  alignItems: 'center',
  gap: 1.5,
};

// ── Component ──────────────────────────────────────────────────────────────

export function UserConfirmDialog({ open, user, variant, onClose, onConfirmed, onError }: UserConfirmDialogProps) {
  const [isLoading, setIsLoading] = useState(false);
  const cfg = VARIANT_CONFIG[variant];

  const handleConfirm = async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      if (variant === 'delete') {
        await userService.deleteUser(user.id);
        onConfirmed();
      } else if (variant === 'deactivate') {
        const updated = await userService.deactivateUser(user.id);
        onConfirmed(updated);
      } else {
        const updated = await userService.reactivateUser(user.id);
        onConfirmed(updated);
      }
      onClose();
    } catch (error) {
      consoleLog(LogType.ERROR, `Failed to ${variant} user`, error);
      onError(cfg.errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth sx={DIALOG_PAPER_SX}>
      <DialogTitle sx={{ ...dialogTitleBaseSx, background: cfg.gradient }}>
        {cfg.icon}
        <Typography variant="h6" sx={{ color: 'white', fontWeight: 'bold' }}>
          {cfg.title}
        </Typography>
      </DialogTitle>

      <DialogContent sx={{ px: 3, pt: 3.5, pb: 1 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, mt: 2 }}>
          <Avatar
            src={user?.avatarUrl || undefined}
            sx={{
              width: 64,
              height: 64,
              bgcolor: cfg.avatarColor,
              fontSize: '1.4rem',
              fontWeight: 700,
              border: '2px solid var(--border-primary)',
            }}
          >
            {user ? getInitials(user.firstName, user.lastName) : ''}
          </Avatar>

          <Box sx={{ textAlign: 'center' }}>
            <Typography variant="subtitle1" sx={{ color: 'var(--text-primary)', fontWeight: 700, lineHeight: 1.3 }}>
              {user?.firstName} {user?.lastName}
            </Typography>
            <Typography variant="body2" sx={{ color: 'var(--text-secondary)', mt: 0.25 }}>
              {user?.email}
            </Typography>
          </Box>

          <Box
            sx={{
              width: '100%',
              backgroundColor: cfg.warningBg,
              border: `1px solid ${cfg.warningBorder}`,
              borderRadius: '10px',
              px: 2,
              py: 1.5,
              textAlign: 'center',
            }}
          >
            <Typography variant="body2" sx={{ color: 'var(--text-primary)' }}>
              {cfg.warningText}
            </Typography>
            {cfg.warningCaption && (
              <Typography variant="caption" sx={{ color: '#f87171', mt: 0.5, display: 'block', fontStyle: 'italic' }}>
                {cfg.warningCaption}
              </Typography>
            )}
          </Box>
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2.5, gap: 1.5 }}>
        <Button
          onClick={onClose}
          variant="outlined"
          sx={{ color: 'var(--text-secondary)', borderColor: 'var(--border-primary)', textTransform: 'none', borderRadius: '10px' }}
        >
          Cancelar
        </Button>
        <Button
          onClick={() => void handleConfirm()}
          variant="contained"
          disabled={isLoading}
          startIcon={isLoading ? <CircularProgress size={16} /> : undefined}
          sx={{
            backgroundColor: cfg.confirmBg,
            color: cfg.confirmTextColor,
            fontWeight: 600,
            textTransform: 'none',
            borderRadius: '10px',
            px: 3,
            '&:hover': { backgroundColor: cfg.confirmHover },
          }}
        >
          {isLoading ? cfg.loadingLabel : cfg.confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
