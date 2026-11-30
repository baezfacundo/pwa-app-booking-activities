
import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Typography,
  Paper,
  Button,
  IconButton,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
  Tooltip,
  Avatar,
  InputAdornment,
} from '@mui/material';
import {
  Group,
  Add,
  Edit,
  Delete,
  PersonOff,
  PersonAdd,
  Close,
  Search,
  CalendarToday,
  Autorenew,
  Visibility,
  VisibilityOff,
} from '@mui/icons-material';
import PageHeroHeader, { PageHeroIcon } from '../components/PageHeroHeader';
import AppPageScaffold from '../components/AppPageScaffold';
import { useToastNotification } from '../hooks/useToastNotification';
import { userService } from '../services/userService';
import type { User, UserRole, CreateUserRequest } from '../interfaces/UserManagementInterfaces';
import { LogType } from '../helpers/constants';
import { DAY_LABELS_SHORT } from '../helpers/dayUtils';
import { consoleLog } from '../helpers/consoleLogger';
import { getInitials } from '../helpers/userUtils';
import { generateMagicPassword } from '../helpers/passwordUtils';
import {
  DIALOG_PAPER_SX,
  DIALOG_TITLE_SX,
  FIELD_SX,
  PRIMARY_BUTTON_SX,
} from '../helpers/styleConstants';
import { BackToAdminButton } from '../components/BackToAdminButton';
import { UserEditDialog } from '../components/UserEditDialog';
import { UserConfirmDialog } from '../components/UserConfirmDialog';
import { UserScheduleDialog } from '../components/UserScheduleDialog';
import type { ConfirmVariant } from '../components/UserConfirmDialog';

// ── Types ──────────────────────────────────────────────────────────────────

interface CreateFormData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  role: UserRole;
  weeklyLimit: number | '';
}

const EMPTY_CREATE_FORM: CreateFormData = {
  email: '',
  password: '',
  firstName: '',
  lastName: '',
  birthDate: '',
  role: 'member',
  weeklyLimit: 1,
};

// ── Main Component ────────────────────────────────────────────────────────

function UserManagementPage() {
  const { toast, showError, showSuccess, hideToast } = useToastNotification();

  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Edit dialog
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  // Create dialog
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [createForm, setCreateForm] = useState<CreateFormData>(EMPTY_CREATE_FORM);
  const [isCreating, setIsCreating] = useState(false);
  const [showCreatePassword, setShowCreatePassword] = useState(false);

  // Schedule dialog
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false);
  const [scheduleUser, setScheduleUser] = useState<User | null>(null);

  // Confirm dialog (delete / deactivate / reactivate)
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [confirmUser, setConfirmUser] = useState<User | null>(null);
  const [confirmVariant, setConfirmVariant] = useState<ConfirmVariant>('delete');

  // ── Data loading ────────────────────────────────────────────────────────

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await userService.listUsers();
      setUsers(data);
    } catch (error) {
      consoleLog(LogType.ERROR, 'Failed to load users', error);
      showError('No se pudieron cargar los usuarios');
    } finally {
      setIsLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  // ── Filtered users ──────────────────────────────────────────────────────

  const filteredUsers = users.filter((u) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      u.firstName.toLowerCase().includes(q) ||
      u.lastName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
    );
  });

  // ── Schedule handlers ───────────────────────────────────────────────────

  const handleOpenSchedule = (user: User) => {
    setScheduleUser(user);
    setScheduleDialogOpen(true);
  };

  // ── Edit handlers ───────────────────────────────────────────────────────

  const handleOpenEdit = (user: User) => {
    setEditingUser(user);
    setEditDialogOpen(true);
  };

  // ── Create handlers ─────────────────────────────────────────────────────

  const handleOpenCreate = () => {
    setCreateForm(EMPTY_CREATE_FORM);
    setShowCreatePassword(false);
    setCreateDialogOpen(true);
  };

  const handleCloseCreate = () => {
    setCreateDialogOpen(false);
    setCreateForm(EMPTY_CREATE_FORM);
    setShowCreatePassword(false);
  };

  const handleGeneratePassword = () => {
    setCreateForm((f) => ({ ...f, password: generateMagicPassword() }));
    setShowCreatePassword(true);
  };

  const handleSaveCreate = async () => {
    if (!createForm.email || !createForm.password || !createForm.firstName || !createForm.lastName) {
      showError('Por favor, complete todos los campos obligatorios');
      return;
    }
    setIsCreating(true);
    try {
      const payload: CreateUserRequest = {
        email: createForm.email,
        password: createForm.password,
        firstName: createForm.firstName,
        lastName: createForm.lastName,
        ...(createForm.birthDate ? { birthDate: createForm.birthDate } : {}),
        role: createForm.role,
      };
      if (createForm.weeklyLimit !== '') {
        const limit = Number(createForm.weeklyLimit);
        if (!Number.isInteger(limit) || limit < 0 || limit > 2) {
          showError('El límite semanal debe ser un número entero entre 0 y 2');
          setIsCreating(false);
          return;
        }
        payload.weeklyLimit = limit;
      }
      const newUser = await userService.createUser(payload);
      setUsers((prev) => [...prev, newUser]);
      showSuccess('Usuario creado correctamente');
      handleCloseCreate();
    } catch (error) {
      consoleLog(LogType.ERROR, 'Failed to create user', error);
      showError('No se pudo crear el usuario. El correo puede estar en uso.');
    } finally {
      setIsCreating(false);
    }
  };

  // ── Confirm dialog handlers ─────────────────────────────────────────────

  const handleOpenDelete = (user: User) => {
    setConfirmUser(user);
    setConfirmVariant('delete');
    setConfirmDialogOpen(true);
  };

  const handleOpenToggleActive = (user: User) => {
    setConfirmUser(user);
    setConfirmVariant(user.isActive ? 'deactivate' : 'reactivate');
    setConfirmDialogOpen(true);
  };

  const handleCloseConfirm = () => {
    setConfirmDialogOpen(false);
    setConfirmUser(null);
  };

  const handleConfirmed = (result?: User) => {
    if (confirmVariant === 'delete') {
      setUsers((prev) => prev.filter((u) => u.id !== confirmUser?.id));
      showSuccess('Usuario eliminado permanentemente');
    } else {
      if (result) setUsers((prev) => prev.map((u) => (u.id === result.id ? result : u)));
      showSuccess(confirmVariant === 'deactivate' ? 'Usuario deshabilitado correctamente' : 'Usuario habilitado correctamente');
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────

  return (
    <AppPageScaffold
      topContent={<BackToAdminButton />}
      cardSx={{ padding: 3 }}
      toast={toast}
      onToastClose={hideToast}
    >

          {/* Header */}
          <PageHeroHeader
            hero={(
              <PageHeroIcon
                sx={{
                  borderRadius: 'var(--radius-xl)',
                  bgcolor: 'var(--bg-overlay-medium)',
                  border: '0.125rem solid var(--bg-overlay-strong)',
                  boxShadow: 'var(--shadow-medium)',
                }}
              >
                <Group sx={{ fontSize: { xs: 32, sm: 36, lg: 34 }, color: '#60a5fa' }} />
              </PageHeroIcon>
            )}
            title="Gestión de Usuarios"
            subtitle="Crea, modifica y deshabilita los usuarios."
          />

          {/* Toolbar */}
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 2,
              mb: 3,
              justifyContent: 'flex-end',
            }}
          >
            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
              <TextField
                size="small"
                placeholder="Buscar usuario..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search sx={{ color: 'var(--text-secondary)', fontSize: 18 }} />
                    </InputAdornment>
                  ),
                }}
                sx={{
                  width: { xs: '100%', sm: 400 },
                  ...FIELD_SX,
                }}
              />
              <Button
                variant="contained"
                size="small"
                startIcon={<Add />}
                onClick={handleOpenCreate}
                sx={{
                  ...PRIMARY_BUTTON_SX,
                  px: 2,
                  height: 40,
                  minHeight: 'unset',
                }}
              >
                Nuevo Usuario
              </Button>
            </Box>
          </Box>

          {/* Table */}
          {isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
              <CircularProgress sx={{ color: '#60a5fa' }} />
            </Box>
          ) : (
            <TableContainer
              component={Paper}
              elevation={0}
              sx={{
                backgroundColor: 'var(--surface-secondary)',
                border: '1px solid var(--border-primary)',
                borderRadius: '16px',
                overflowX: 'auto',
                overflowY: 'hidden',
                maxWidth: '100%',
                WebkitOverflowScrolling: 'touch',
              }}
            >
              <Table
                sx={{
                  minWidth: { xs: 560, sm: 760 },
                }}
              >
                <TableHead>
                  <TableRow
                    sx={{
                      backgroundColor: 'var(--bg-overlay-medium)',
                      '& .MuiTableCell-root': {
                        color: 'var(--text-secondary)',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        borderBottom: '1px solid var(--border-primary)',
                        py: { xs: 1.25, sm: 1.75 },
                        px: { xs: 1, sm: 2 },
                        verticalAlign: 'middle',
                      },
                    }}
                  >
                    <TableCell>Usuario</TableCell>
                    <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>Correo</TableCell>
                    <TableCell>Rol</TableCell>
                    <TableCell>Horario</TableCell>
                    <TableCell>Estado</TableCell>
                    <TableCell align="right">Acciones</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredUsers.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        align="center"
                        sx={{ color: 'var(--text-secondary)', py: 6 }}
                      >
                        {searchQuery ? 'No se encontraron usuarios con ese criterio' : 'No hay usuarios registrados'}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredUsers.map((user) => (
                      <TableRow
                        key={user.id}
                        sx={{
                          '&:hover': { backgroundColor: 'var(--bg-overlay-light)' },
                          '& .MuiTableCell-root': {
                            color: 'var(--text-primary)',
                            borderBottom: '1px solid var(--border-primary)',
                            py: { xs: 1.25, sm: 1.5 },
                            px: { xs: 1, sm: 2 },
                          },
                        }}
                      >
                        {/* User name + avatar */}
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                            <Avatar
                              src={user.avatarUrl || undefined}
                              sx={{
                                width: 38,
                                height: 38,
                                bgcolor: user.isActive ? '#60a5fa' : 'var(--text-disabled)',
                                fontSize: '0.85rem',
                                fontWeight: 700,
                              }}
                            >
                              {getInitials(user.firstName, user.lastName)}
                            </Avatar>
                            <Box>
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                {user.firstName} {user.lastName}
                              </Typography>
                              {user.role !== 'admin' && (
                                <Typography variant="caption" sx={{ color: 'var(--text-secondary)' }}>
                                  Límite semanal: {user.weeklyLimit ?? '–'}
                                </Typography>
                              )}
                            </Box>
                          </Box>
                        </TableCell>

                        {/* Email */}
                        <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                          <Typography variant="body2">{user.email}</Typography>
                        </TableCell>

                        {/* Role */}
                        <TableCell>
                          <Chip
                            label={user.role === 'admin' ? 'Admin' : 'Miembro'}
                            size="small"
                            sx={{
                              backgroundColor: user.role === 'admin' ? 'rgba(96,165,250,0.18)' : 'rgba(74,222,128,0.14)',
                              color: user.role === 'admin' ? '#60a5fa' : '#4ade80',
                              fontWeight: 600,
                              fontSize: '0.72rem',
                            }}
                          />
                        </TableCell>

                        {/* Default schedule */}
                        <TableCell>
                          {user.role === 'admin' || !user.defaultSchedule?.length ? (
                            <Typography variant="caption" sx={{ color: 'var(--text-disabled)', fontStyle: 'italic' }}>
                              –
                            </Typography>
                          ) : (
                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                              {user.defaultSchedule.map((s) => (
                                <Chip
                                  key={`${s.day}|${s.time}`}
                                  label={`${DAY_LABELS_SHORT[s.day] ?? s.day} ${s.time}`}
                                  size="small"
                                  sx={{
                                    backgroundColor: 'rgba(167,139,250,0.15)',
                                    color: '#a78bfa',
                                    fontSize: '0.68rem',
                                    height: 20,
                                    '& .MuiChip-label': { px: 0.75 },
                                  }}
                                />
                              ))}
                            </Box>
                          )}
                        </TableCell>

                        {/* Active status */}
                        <TableCell>
                          <Chip
                            label={user.isActive ? 'Activo' : 'Inactivo'}
                            size="small"
                            sx={{
                              backgroundColor: user.isActive ? 'rgba(74,222,128,0.14)' : 'rgba(248,113,113,0.14)',
                              color: user.isActive ? '#4ade80' : '#f87171',
                              fontWeight: 600,
                              fontSize: '0.72rem',
                            }}
                          />
                        </TableCell>

                        {/* Actions */}
                        <TableCell align="right">
                          <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                            <Tooltip title={user.role === 'admin' ? 'No aplica para administradores' : 'Horario semanal'}>
                              <span>
                                <IconButton
                                  size="small"
                                  disabled={user.role === 'admin'}
                                  onClick={() => handleOpenSchedule(user)}
                                  sx={{ color: '#a78bfa', '&:hover': { backgroundColor: 'rgba(167,139,250,0.1)' } }}
                                >
                                  <CalendarToday fontSize="small" />
                                </IconButton>
                              </span>
                            </Tooltip>
                            <Tooltip title="Editar usuario">
                              <IconButton
                                size="small"
                                onClick={() => handleOpenEdit(user)}
                                sx={{ color: '#60a5fa', '&:hover': { backgroundColor: 'rgba(96,165,250,0.1)' } }}
                              >
                                <Edit fontSize="small" />
                              </IconButton>
                            </Tooltip>

                            <Tooltip title={user.isActive ? 'Deshabilitar usuario' : 'Habilitar usuario'}>
                              <IconButton
                                size="small"
                                onClick={() => handleOpenToggleActive(user)}
                                sx={{
                                  color: user.isActive ? '#f59e0b' : '#4ade80',
                                  '&:hover': {
                                    backgroundColor: user.isActive ? 'rgba(245,158,11,0.1)' : 'rgba(74,222,128,0.1)',
                                  },
                                }}
                              >
                                {user.isActive ? <PersonOff fontSize="small" /> : <PersonAdd fontSize="small" />}
                              </IconButton>
                            </Tooltip>

                            <Tooltip title="Eliminar usuario">
                              <IconButton
                                size="small"
                                onClick={() => handleOpenDelete(user)}
                                sx={{ color: '#f87171', '&:hover': { backgroundColor: 'rgba(248,113,113,0.1)' } }}
                              >
                                <Delete fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </Box>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          {/* User count */}
          {!isLoading && (
            <Typography variant="caption" sx={{ color: 'var(--text-secondary)', mt: 1.5, display: 'block', textAlign: 'right' }}>
              {filteredUsers.length} {filteredUsers.length === 1 ? 'usuario' : 'usuarios'}
              {searchQuery && ` encontrados de ${users.length} en total`}
            </Typography>
          )}


      {/* ── Schedule Dialog ──────────────────────────────────────────────── */}
      <UserScheduleDialog
        open={scheduleDialogOpen}
        user={scheduleUser}
        onClose={() => { setScheduleDialogOpen(false); setScheduleUser(null); }}
        onSaved={(updated) => {
          setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
          setScheduleDialogOpen(false);
          setScheduleUser(null);
          showSuccess('Horario actualizado correctamente');
        }}
        onError={showError}
      />

      {/* ── Edit Dialog ─────────────────────────────────────────────────── */}
      <UserEditDialog
        open={editDialogOpen}
        user={editingUser}
        onClose={() => { setEditDialogOpen(false); setEditingUser(null); }}
        onSaved={(updated) => {
          setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
          showSuccess('Usuario actualizado correctamente');
        }}
        onError={showError}
      />

      {/* ── Create Dialog ────────────────────────────────────────────────── */}
      <Dialog open={createDialogOpen} onClose={handleCloseCreate} maxWidth="sm" fullWidth sx={DIALOG_PAPER_SX}>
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
            <Add sx={{ color: 'white', fontSize: 24 }} />
          </Box>
          <Typography variant="h6" sx={{ color: 'white', fontWeight: 'bold' }}>
            Nuevo Usuario
          </Typography>
          <IconButton onClick={handleCloseCreate} size="small" sx={{ color: 'white', ml: 'auto' }}>
            <Close />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ px: 3, pt: 3, pb: 1 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, mt: 2 }}>
            <TextField
              fullWidth
              label="Correo electrónico *"
              type="email"
              value={createForm.email}
              onChange={(e) => setCreateForm((f) => ({ ...f, email: e.target.value }))}
              sx={FIELD_SX}
            />
            <TextField
              fullWidth
              label="Contraseña *"
              type={showCreatePassword ? 'text' : 'password'}
              value={createForm.password}
              onChange={(e) => setCreateForm((f) => ({ ...f, password: e.target.value }))}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <Tooltip title="Generar contraseña (Magic + 4 números)">
                      <IconButton edge="end" onClick={handleGeneratePassword} aria-label="Generar contraseña">
                        <Autorenew fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title={showCreatePassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
                      <IconButton
                        edge="end"
                        onClick={() => setShowCreatePassword((prev) => !prev)}
                        aria-label={showCreatePassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      >
                        {showCreatePassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                      </IconButton>
                    </Tooltip>
                  </InputAdornment>
                ),
              }}
              sx={FIELD_SX}
            />
            <Box sx={{ display: 'flex', gap: 2 }}>
              <TextField
                fullWidth
                label="Nombre *"
                value={createForm.firstName}
                onChange={(e) => setCreateForm((f) => ({ ...f, firstName: e.target.value }))}
                sx={FIELD_SX}
              />
              <TextField
                fullWidth
                label="Apellido *"
                value={createForm.lastName}
                onChange={(e) => setCreateForm((f) => ({ ...f, lastName: e.target.value }))}
                sx={FIELD_SX}
              />
            </Box>            
            <FormControl fullWidth sx={FIELD_SX}>
              <InputLabel id="create-role-label">Rol</InputLabel>
              <Select
                label="Rol"
                value={createForm.role}
                onChange={(e) => setCreateForm((f) => ({ ...f, role: e.target.value as UserRole }))}
                sx={{ color: 'var(--text-primary)' }}
              >
                <MenuItem value="member">Miembro</MenuItem>
                <MenuItem value="admin">Admin</MenuItem>
              </Select>
            </FormControl>
            {createForm.role === 'member' && (
              <TextField
                fullWidth
                label="Límite semanal"
                type="number"
                value={createForm.weeklyLimit}
                onChange={(e) => setCreateForm((f) => ({ ...f, weeklyLimit: e.target.value === '' ? '' : Number(e.target.value) }))}
                inputProps={{ min: 0, max: 2 }}
                sx={FIELD_SX}
              />
            )}
            <TextField
              fullWidth
              label="Fecha de nacimiento (opcional)"
              type="date"
              value={createForm.birthDate}
              onChange={(e) => setCreateForm((f) => ({ ...f, birthDate: e.target.value }))}
              InputLabelProps={{ shrink: true }}
              sx={FIELD_SX}
            />
          </Box>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2.5, gap: 1.5 }}>
          <Button
            onClick={handleCloseCreate}
            variant="outlined"
            sx={{ color: 'var(--text-secondary)', borderColor: 'var(--border-primary)', textTransform: 'none', borderRadius: '10px' }}
          >
            Cancelar
          </Button>
          <Button
            onClick={() => void handleSaveCreate()}
            variant="contained"
            disabled={isCreating}
            startIcon={isCreating ? <CircularProgress size={16} /> : undefined}
            sx={PRIMARY_BUTTON_SX}
          >
            {isCreating ? 'Creando...' : 'Crear Usuario'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Confirm Dialog (delete / deactivate / reactivate) ────────────── */}
      <UserConfirmDialog
        open={confirmDialogOpen}
        user={confirmUser}
        variant={confirmVariant}
        onClose={handleCloseConfirm}
        onConfirmed={handleConfirmed}
        onError={showError}
      />
    </AppPageScaffold>
  );
}

export default UserManagementPage;
