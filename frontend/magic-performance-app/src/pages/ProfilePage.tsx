import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Avatar,
  TextField,
  Paper,
  Button,
  IconButton,
  Divider,
  InputAdornment,
  CircularProgress,
} from '@mui/material';
import {
  Edit,
  Save,
  Cancel,
  CalendarToday,
  Email,
  Person,
  Lock,
  Visibility,
  VisibilityOff,
  Logout,
  PhotoCamera,
} from '@mui/icons-material';
import PageHeroHeader from '../components/PageHeroHeader';
import AppPageScaffold from '../components/AppPageScaffold';
import { DAY_NAME_BY_ID, DEFAULT_WEEKLY_SCHEDULE, parseLocalIsoDate, calculateAge } from '../helpers/dayUtils';
import { useToastNotification } from '../hooks/useToastNotification';
import type { ScheduleItem, User, UserRole } from '../interfaces/UserManagementInterfaces';
import { useAuth } from '../context/AuthContext';
import { userService } from '../services/userService';
import { consoleLog } from '../helpers/consoleLogger';
import { LogType, ROUTES, VALIDATION_MESSAGES } from '../helpers/constants';
import BlobService from '../services/blobService';

interface ProfileState {
  email: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  avatar: string | null;
  role: UserRole;
  weeklyLimit: number;
  weeklySchedule: Record<string, string | null>;
}

interface EditableProfileState {
  firstName: string;
  lastName: string;
  birthDate: string;
}

interface PasswordState {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

interface PasswordVisibilityState {
  current: boolean;
  new: boolean;
  confirm: boolean;
}

const EMPTY_PASSWORD_STATE: PasswordState = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

const DEFAULT_PASSWORD_VISIBILITY: PasswordVisibilityState = {
  current: false,
  new: false,
  confirm: false,
};

const MAX_AVATAR_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

type ApiErrorLike = {
  response?: {
    data?: {
      error?: string;
      message?: string;
    };
  };
};

function getApiErrorMessage(error: unknown): string | undefined {
  const apiError = error as ApiErrorLike;
  return apiError.response?.data?.error || apiError.response?.data?.message;
}

function buildWeeklySchedule(defaultSchedule: ScheduleItem[]): Record<string, string | null> {
  const weeklySchedule = { ...DEFAULT_WEEKLY_SCHEDULE };

  defaultSchedule.forEach(({ day, time }) => {
    const normalizedDay = day.trim().toLowerCase();
    const dayLabel = DAY_NAME_BY_ID[normalizedDay as keyof typeof DAY_NAME_BY_ID] ?? day;

    if (dayLabel in weeklySchedule) {
      weeklySchedule[dayLabel as keyof typeof DEFAULT_WEEKLY_SCHEDULE] = time;
    }
  });

  return weeklySchedule;
}

function buildProfileState(user: User | null): ProfileState {
  if (!user) {
    return {
      email: '',
      firstName: '',
      lastName: '',
      birthDate: '',
      avatar: null,
      role: 'member',
      weeklyLimit: 0,
      weeklySchedule: { ...DEFAULT_WEEKLY_SCHEDULE },
    };
  }

  return {
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    birthDate: user.birthDate,
    avatar: user.avatarUrl || null,
    role: user.role,
    weeklyLimit: user.weeklyLimit,
    weeklySchedule: buildWeeklySchedule(user.defaultSchedule),
  };
}

function buildEditableProfileState(profile: ProfileState): EditableProfileState {
  return {
    firstName: profile.firstName,
    lastName: profile.lastName,
    birthDate: profile.birthDate,
  };
}

function formatBirthDate(date: string): string {
  if (!date) {
    return 'Sin fecha registrada';
  }

  const parsedDate = parseLocalIsoDate(date);

  if (!parsedDate) {
    return date;
  }

  return parsedDate.toLocaleDateString('es-ES', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function ProfilePage() {
  const { user, setAuthenticatedUser, logout } = useAuth();
  const navigate = useNavigate();
  const [userProfile, setUserProfile] = useState<ProfileState>(() => buildProfileState(user));
  const [editableProfile, setEditableProfile] = useState<EditableProfileState>(() => buildEditableProfileState(buildProfileState(user)));
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isEditingPassword, setIsEditingPassword] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [passwordData, setPasswordData] = useState<PasswordState>(EMPTY_PASSWORD_STATE);
  const [passwordVisibility, setPasswordVisibility] = useState<PasswordVisibilityState>(DEFAULT_PASSWORD_VISIBILITY);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [errors, setErrors] = useState({
    firstName: '',
    lastName: '',
    birthDate: '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const { toast, showError, showSuccess, hideToast } = useToastNotification();

  useEffect(() => {
    const profileState = buildProfileState(user);
    setUserProfile(profileState);
    setEditableProfile(buildEditableProfileState(profileState));
  }, [user]);

  const handleEditChange = (field: keyof EditableProfileState, value: string) => {
    setEditableProfile((prev) => ({
      ...prev,
      [field]: value,
    }));

    if (errors[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: '',
      }));
    }
  };

  const handlePasswordChange = (field: keyof PasswordState, value: string) => {
    setPasswordData((prev) => ({
      ...prev,
      [field]: value,
    }));

    if (errors[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: '',
      }));
    }
  };

  const validateProfile = () => {
    const nextErrors = {
      firstName: '',
      lastName: '',
      birthDate: '',
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    };

    if (!editableProfile.firstName.trim()) {
      nextErrors.firstName = VALIDATION_MESSAGES.FIRST_NAME_REQUIRED;
    }

    if (!editableProfile.lastName.trim()) {
      nextErrors.lastName = VALIDATION_MESSAGES.LAST_NAME_REQUIRED;
    }

    if (!editableProfile.birthDate) {
      nextErrors.birthDate = VALIDATION_MESSAGES.BIRTH_DATE_REQUIRED;
    } else if (calculateAge(editableProfile.birthDate) < 13) {
      nextErrors.birthDate = VALIDATION_MESSAGES.MIN_AGE_GENERIC;
    }

    setErrors(nextErrors);
    return Object.values(nextErrors).every((error) => error === '');
  };

  const handleStartEdit = () => {
    setEditableProfile(buildEditableProfileState(userProfile));
    setErrors((prev) => ({ ...prev, firstName: '', lastName: '', birthDate: '' }));
    setIsEditingProfile(true);
  };

  const handleCancelEdit = () => {
    setEditableProfile(buildEditableProfileState(userProfile));
    setErrors((prev) => ({ ...prev, firstName: '', lastName: '', birthDate: '' }));
    setIsEditingProfile(false);
  };

  const resetPasswordEditor = () => {
    setPasswordData(EMPTY_PASSWORD_STATE);
    setPasswordVisibility(DEFAULT_PASSWORD_VISIBILITY);
    setErrors((prev) => ({
      ...prev,
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    }));
  };

  const handleStartPasswordEdit = () => {
    resetPasswordEditor();
    setIsEditingPassword(true);
  };

  const handleCancelPasswordEdit = () => {
    resetPasswordEditor();
    setIsEditingPassword(false);
  };

  const validatePasswordForm = () => {
    const nextErrors = {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    };

    if (!passwordData.currentPassword.trim()) {
      nextErrors.currentPassword = 'La contraseña actual es requerida';
    }

    if (!passwordData.newPassword.trim()) {
      nextErrors.newPassword = 'La nueva contraseña es requerida';
    } else if (passwordData.newPassword.length < 6) {
      nextErrors.newPassword = 'La nueva contraseña debe tener al menos 6 caracteres';
    }

    if (!passwordData.confirmPassword.trim()) {
      nextErrors.confirmPassword = 'Debes confirmar la nueva contraseña';
    } else if (passwordData.newPassword !== passwordData.confirmPassword) {
      nextErrors.confirmPassword = 'Las contraseñas no coinciden';
    }

    if (
      passwordData.currentPassword.trim() &&
      passwordData.newPassword.trim() &&
      passwordData.currentPassword === passwordData.newPassword
    ) {
      nextErrors.newPassword = 'La nueva contraseña debe ser distinta a la actual';
    }

    setErrors((prev) => ({
      ...prev,
      ...nextErrors,
    }));

    return Object.values(nextErrors).every((error) => error === '');
  };

  const handleSavePassword = async () => {
    if (!user?.id) {
      showError('No se pudo identificar al usuario actual');
      return;
    }

    if (!validatePasswordForm()) {
      return;
    }

    setIsSavingPassword(true);

    try {
      const response = await userService.changeUserPassword(user.id, {
        currentPassword: passwordData.currentPassword.trim(),
        newPassword: passwordData.newPassword.trim(),
      });

      handleCancelPasswordEdit();
      showSuccess(response.message || 'Contraseña actualizada correctamente');
    } catch (error: unknown) {
      const apiMessage = getApiErrorMessage(error);
      showError(apiMessage || 'No se pudo actualizar la contraseña. Intenta nuevamente.');
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!user?.id) {
      showError('No se pudo identificar al usuario actual');
      return;
    }

    if (!validateProfile()) {
      return;
    }

    setIsSavingProfile(true);

    try {
      const updatedUser = await userService.updateUserProfile(user.id, {
        firstName: editableProfile.firstName.trim(),
        lastName: editableProfile.lastName.trim(),
        birthDate: editableProfile.birthDate,
      });

      const nextProfileState = buildProfileState(updatedUser);
      setUserProfile(nextProfileState);
      setEditableProfile(buildEditableProfileState(nextProfileState));
      setAuthenticatedUser(updatedUser);
      setIsEditingProfile(false);
      showSuccess('Perfil actualizado correctamente');
    } catch (error: unknown) {
      const apiMessage = getApiErrorMessage(error);
      showError(apiMessage || 'No se pudo actualizar el perfil. Intenta nuevamente.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      await logout();
      navigate(ROUTES.LOGIN, { replace: true });
    } catch (error) {
      consoleLog(LogType.ERROR, 'Error during logout', error);
      showError('Error al cerrar sesión');
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleAvatarButtonClick = () => {
    if (isUploadingAvatar) {
      return;
    }

    avatarInputRef.current?.click();
  };

  const handleAvatarChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    event.target.value = '';

    if (!selectedFile) {
      return;
    }

    if (!user?.id) {
      showError('No se pudo identificar al usuario actual');
      return;
    }

    if (!ALLOWED_AVATAR_MIME_TYPES.has(selectedFile.type)) {
      showError('Solo se permiten imágenes JPG, PNG, WEBP o GIF');
      return;
    }

    if (selectedFile.size > MAX_AVATAR_FILE_SIZE_BYTES) {
      showError('La imagen no puede superar los 5 MB');
      return;
    }

    setIsUploadingAvatar(true);

    try {
      const avatarUrl = await BlobService.uploadUserAvatar(user.id, selectedFile);
      const updatedUser = await userService.updateUserProfile(user.id, { avatarUrl });
      const nextProfileState = buildProfileState(updatedUser);

      setUserProfile(nextProfileState);
      setEditableProfile(buildEditableProfileState(nextProfileState));
      setAuthenticatedUser(updatedUser);
      showSuccess('Avatar actualizado correctamente');
    } catch (error: unknown) {
      consoleLog(LogType.ERROR, 'Error uploading avatar', error);
      const apiMessage = getApiErrorMessage(error);
      showError(apiMessage || 'No se pudo actualizar el avatar. Intenta nuevamente.');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  return (
    <AppPageScaffold
      cardSx={{ borderRadius: { xs: '1rem', sm: '1.25rem', md: '1.5rem' }, padding: { xs: 2, sm: 3, md: 4 } }}
      toast={toast}
      onToastClose={hideToast}
    >
          <PageHeroHeader
            sx={{ mb: { xs: 3, sm: 4, lg: 3 } }}
            hero={(
              <Box sx={{ position: 'relative', mb: { xs: 1.5, sm: 2, lg: 1.5 }, display: 'inline-flex' }}>
                <Avatar
                  className="app-profile-avatar"
                  src={userProfile.avatar || undefined}
                  alt={`${userProfile.firstName} ${userProfile.lastName}`.trim() || userProfile.email}
                  sx={{
                    width: { xs: 84, sm: 96, lg: 92 },
                    height: { xs: 84, sm: 96, lg: 92 },
                    border: '0.1875rem solid var(--accent-primary)',
                    fontSize: { xs: '2rem', sm: '2.35rem', lg: '2.2rem' },
                    bgcolor: 'var(--surface-secondary)',
                    boxShadow: 'var(--shadow-medium)',
                  }}
                />
                <IconButton
                  onClick={handleAvatarButtonClick}
                  disabled={isUploadingAvatar}
                  sx={{
                    position: 'absolute',
                    bottom: { xs: -2, sm: 2, lg: 1 },
                    right: { xs: -2, sm: 2, lg: 1 },
                    bgcolor: 'var(--accent-primary)',
                    color: 'var(--button-text)',
                    border: '0.125rem solid var(--surface-primary)',
                    width: { xs: 30, sm: 34, lg: 32 },
                    height: { xs: 30, sm: 34, lg: 32 },
                    '&:hover': {
                      bgcolor: 'var(--accent-secondary)',
                      transform: 'scale(1.08)',
                      boxShadow: 'var(--shadow-medium)',
                    },
                    '&.Mui-disabled': {
                      bgcolor: 'var(--accent-primary)',
                      color: 'var(--button-text)',
                      opacity: 0.7,
                    },
                    transition: 'all 0.2s ease',
                  }}
                  size="small"
                >
                  {isUploadingAvatar ? <CircularProgress size={16} color="inherit" /> : <PhotoCamera sx={{ fontSize: { xs: 14, sm: 16, lg: 15 } }} />}
                </IconButton>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
                  onChange={handleAvatarChange}
                  style={{ display: 'none' }}
                />
              </Box>
            )}
            title="Mi Perfil"
          />

          <Box className="space-y-6">
            <Box className="mb-4 sm:mb-6">
              <Box className="flex items-center justify-between mb-2">
                <Typography variant="body2" sx={{ color: 'var(--text-secondary)', fontWeight: 600, fontSize: { xs: '0.875rem', sm: '0.9rem' } }}>
                  Información Personal
                </Typography>
                {!isEditingProfile ? (
                  <IconButton
                    size="small"
                    onClick={handleStartEdit}
                    sx={{
                      color: 'var(--accent-primary)',
                      backgroundColor: 'var(--surface-secondary)',
                      border: '0.0625rem solid var(--border-primary)',
                      width: { xs: 36, sm: 40 },
                      height: { xs: 36, sm: 40 },
                      '&:hover': {
                        color: 'var(--button-text)',
                        backgroundColor: 'var(--accent-primary)',
                        transform: 'scale(1.05)',
                        boxShadow: 'var(--shadow-medium)',
                      },
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <Edit sx={{ fontSize: { xs: 18, sm: 20 } }} />
                  </IconButton>
                ) : (
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <IconButton
                      size="small"
                      onClick={handleSaveProfile}
                      disabled={isSavingProfile}
                      sx={{
                        color: 'var(--button-text)',
                        backgroundColor: 'var(--status-success)',
                        width: { xs: 36, sm: 40 },
                        height: { xs: 36, sm: 40 },
                        '&:hover': {
                          backgroundColor: '#2e7d32',
                          transform: 'scale(1.05)',
                          boxShadow: 'var(--shadow-medium)',
                        },
                        '&.Mui-disabled': {
                          backgroundColor: 'rgba(46, 125, 50, 0.5)',
                          color: 'rgba(255, 255, 255, 0.8)',
                        },
                        transition: 'all 0.2s ease',
                      }}
                    >
                      {isSavingProfile ? <CircularProgress size={18} color="inherit" /> : <Save sx={{ fontSize: { xs: 18, sm: 20 } }} />}
                    </IconButton>
                    <IconButton
                      size="small"
                      onClick={handleCancelEdit}
                      disabled={isSavingProfile}
                      sx={{
                        color: 'var(--button-text)',
                        backgroundColor: 'var(--status-error)',
                        width: { xs: 36, sm: 40 },
                        height: { xs: 36, sm: 40 },
                        '&:hover': {
                          backgroundColor: '#c62828',
                          transform: 'scale(1.05)',
                          boxShadow: 'var(--shadow-medium)',
                        },
                        '&.Mui-disabled': {
                          backgroundColor: 'rgba(198, 40, 40, 0.5)',
                          color: 'rgba(255, 255, 255, 0.8)',
                        },
                        transition: 'all 0.2s ease',
                      }}
                    >
                      <Cancel sx={{ fontSize: { xs: 18, sm: 20 } }} />
                    </IconButton>
                  </Box>
                )}
              </Box>

              <Paper
                elevation={0}
                sx={{
                  backgroundColor: 'var(--surface-secondary)',
                  border: '0.0625rem solid var(--border-primary)',
                  borderRadius: '0.75rem',
                  p: { xs: 2, sm: 3 },
                }}
              >
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                  <TextField
                    fullWidth
                    id="profile-email"
                    name="email"
                    label="Correo Electrónico"
                    value={userProfile.email}
                    disabled
                    variant="outlined"
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <Email sx={{ color: 'var(--text-secondary)' }} />
                        </InputAdornment>
                      ),
                    }}
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        backgroundColor: 'var(--surface-primary)',
                        borderRadius: '0.5rem',
                        '&.Mui-disabled': {
                          backgroundColor: 'var(--surface-primary)',
                          opacity: 1,
                        },
                        '& fieldset': {
                          borderColor: 'var(--border-primary)',
                        },
                        '& input.Mui-disabled': {
                          WebkitTextFillColor: 'var(--text-primary)',
                          opacity: 1,
                        },
                      },
                      '& .MuiFormLabel-root': {
                        color: 'var(--text-secondary)',
                      },
                      '& .MuiFormLabel-root.Mui-disabled': {
                        color: 'var(--text-secondary)',
                        opacity: 1,
                      },
                    }}
                  />

                  <TextField
                    fullWidth
                    id="profile-firstName"
                    name="firstName"
                    label="Nombre"
                    value={isEditingProfile ? editableProfile.firstName : userProfile.firstName}
                    onChange={(event) => handleEditChange('firstName', event.target.value)}
                    error={!!errors.firstName}
                    helperText={errors.firstName}
                    disabled={!isEditingProfile || isSavingProfile}
                    variant="outlined"
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <Person sx={{ color: 'var(--text-secondary)' }} />
                        </InputAdornment>
                      ),
                    }}
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        backgroundColor: 'var(--surface-primary)',
                        borderRadius: '0.5rem',
                        '& fieldset': {
                          borderColor: 'var(--border-primary)',
                        },
                        '& input': {
                          WebkitTextFillColor: 'var(--text-primary)',
                          color: 'var(--text-primary)',
                        },
                        '& input.Mui-disabled': {
                          WebkitTextFillColor: 'var(--text-primary)',
                          opacity: 1,
                        },
                      },
                      '& .MuiFormLabel-root': {
                        color: 'var(--text-secondary)',
                      },
                      '& .MuiFormHelperText-root': {
                        color: 'var(--color-error)',
                        marginLeft: 0,
                      },
                    }}
                  />

                  <TextField
                    fullWidth
                    id="profile-lastName"
                    name="lastName"
                    label="Apellido"
                    value={isEditingProfile ? editableProfile.lastName : userProfile.lastName}
                    onChange={(event) => handleEditChange('lastName', event.target.value)}
                    error={!!errors.lastName}
                    helperText={errors.lastName}
                    disabled={!isEditingProfile || isSavingProfile}
                    variant="outlined"
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <Person sx={{ color: 'var(--text-secondary)' }} />
                        </InputAdornment>
                      ),
                    }}
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        backgroundColor: 'var(--surface-primary)',
                        borderRadius: '0.5rem',
                        '& fieldset': {
                          borderColor: 'var(--border-primary)',
                        },
                        '& input': {
                          WebkitTextFillColor: 'var(--text-primary)',
                          color: 'var(--text-primary)',
                        },
                        '& input.Mui-disabled': {
                          WebkitTextFillColor: 'var(--text-primary)',
                          opacity: 1,
                        },
                      },
                      '& .MuiFormLabel-root': {
                        color: 'var(--text-secondary)',
                      },
                      '& .MuiFormHelperText-root': {
                        color: 'var(--color-error)',
                        marginLeft: 0,
                      },
                    }}
                  />

                  <TextField
                    fullWidth
                    id="profile-birthDate"
                    name="birthDate"
                    label="Fecha de Nacimiento"
                    type={isEditingProfile ? 'date' : 'text'}
                    value={isEditingProfile ? editableProfile.birthDate : formatBirthDate(userProfile.birthDate)}
                    onChange={(event) => handleEditChange('birthDate', event.target.value)}
                    error={!!errors.birthDate}
                    helperText={errors.birthDate}
                    disabled={!isEditingProfile || isSavingProfile}
                    variant="outlined"
                    InputLabelProps={isEditingProfile ? { shrink: true } : undefined}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <CalendarToday sx={{ color: 'var(--text-secondary)' }} />
                        </InputAdornment>
                      ),
                    }}
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        backgroundColor: 'var(--surface-primary)',
                        borderRadius: '0.5rem',
                        '& fieldset': {
                          borderColor: 'var(--border-primary)',
                        },
                        '& input': {
                          WebkitTextFillColor: 'var(--text-primary)',
                          color: 'var(--text-primary)',
                        },
                        '& input.Mui-disabled': {
                          WebkitTextFillColor: 'var(--text-primary)',
                          opacity: 1,
                        },
                      },
                      '& .MuiFormLabel-root': {
                        color: 'var(--text-secondary)',
                      },
                      '& .MuiFormHelperText-root': {
                        color: 'var(--color-error)',
                        marginLeft: 0,
                      },
                    }}
                  />

                </Box>
              </Paper>
            </Box>

            <Box className="mb-4 sm:mb-6">
              <Box className="flex items-center justify-between mb-2">
                <Typography variant="body2" sx={{ color: 'var(--text-secondary)', fontWeight: 600, fontSize: { xs: '0.875rem', sm: '0.9rem' } }}>
                  Contraseña
                </Typography>
                {!isEditingPassword ? (
                  <IconButton
                    size="small"
                    onClick={handleStartPasswordEdit}
                    sx={{
                      color: 'var(--accent-primary)',
                      backgroundColor: 'var(--surface-secondary)',
                      border: '0.0625rem solid var(--border-primary)',
                      width: { xs: 36, sm: 40 },
                      height: { xs: 36, sm: 40 },
                      '&:hover': {
                        color: 'var(--button-text)',
                        backgroundColor: 'var(--accent-primary)',
                        transform: 'scale(1.05)',
                        boxShadow: 'var(--shadow-medium)',
                      },
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <Edit sx={{ fontSize: { xs: 18, sm: 20 } }} />
                  </IconButton>
                ) : (
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <IconButton
                      size="small"
                      onClick={handleSavePassword}
                      disabled={isSavingPassword}
                      sx={{
                        color: 'var(--button-text)',
                        backgroundColor: 'var(--status-success)',
                        width: { xs: 36, sm: 40 },
                        height: { xs: 36, sm: 40 },
                        '&:hover': {
                          backgroundColor: '#2e7d32',
                          transform: 'scale(1.05)',
                          boxShadow: 'var(--shadow-medium)',
                        },
                        '&.Mui-disabled': {
                          backgroundColor: 'rgba(46, 125, 50, 0.5)',
                          color: 'rgba(255, 255, 255, 0.8)',
                        },
                        transition: 'all 0.2s ease',
                      }}
                    >
                      {isSavingPassword ? <CircularProgress size={18} color="inherit" /> : <Save sx={{ fontSize: { xs: 18, sm: 20 } }} />}
                    </IconButton>
                    <IconButton
                      size="small"
                      onClick={handleCancelPasswordEdit}
                      disabled={isSavingPassword}
                      sx={{
                        color: 'var(--button-text)',
                        backgroundColor: 'var(--status-error)',
                        width: { xs: 36, sm: 40 },
                        height: { xs: 36, sm: 40 },
                        '&:hover': {
                          backgroundColor: '#c62828',
                          transform: 'scale(1.05)',
                          boxShadow: 'var(--shadow-medium)',
                        },
                        '&.Mui-disabled': {
                          backgroundColor: 'rgba(198, 40, 40, 0.5)',
                          color: 'rgba(255, 255, 255, 0.8)',
                        },
                        transition: 'all 0.2s ease',
                      }}
                    >
                      <Cancel sx={{ fontSize: { xs: 18, sm: 20 } }} />
                    </IconButton>
                  </Box>
                )}
              </Box>

              {isEditingPassword ? (
                <Paper
                  elevation={0}
                  sx={{
                    backgroundColor: 'var(--surface-secondary)',
                    border: '0.0625rem solid var(--border-primary)',
                    borderRadius: '0.75rem',
                    p: { xs: 2, sm: 3 },
                  }}
                >
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                    <TextField
                      fullWidth
                      id="profile-currentPassword"
                      name="currentPassword"
                      label="Contraseña Actual"
                      type={passwordVisibility.current ? 'text' : 'password'}
                      value={passwordData.currentPassword}
                      onChange={(event) => handlePasswordChange('currentPassword', event.target.value)}
                      error={!!errors.currentPassword}
                      helperText={errors.currentPassword}
                      disabled={isSavingPassword}
                      variant="outlined"
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <Lock sx={{ color: 'var(--text-secondary)' }} />
                          </InputAdornment>
                        ),
                        endAdornment: (
                          <InputAdornment position="end">
                            <IconButton
                              edge="end"
                              onClick={() => setPasswordVisibility((prev) => ({ ...prev, current: !prev.current }))}
                              disabled={isSavingPassword}
                              sx={{ color: 'var(--text-secondary)' }}
                            >
                              {passwordVisibility.current ? <VisibilityOff /> : <Visibility />}
                            </IconButton>
                          </InputAdornment>
                        ),
                      }}
                      sx={{
                        '& .MuiOutlinedInput-root': {
                          backgroundColor: 'var(--surface-primary)',
                          borderRadius: '0.5rem',
                          '& fieldset': {
                            borderColor: 'var(--border-primary)',
                          },
                          '& input': {
                            WebkitTextFillColor: 'var(--text-primary)',
                            color: 'var(--text-primary)',
                          },
                        },
                        '& .MuiFormLabel-root': {
                          color: 'var(--text-secondary)',
                        },
                        '& .MuiFormHelperText-root': {
                          color: 'var(--color-error)',
                          marginLeft: 0,
                        },
                      }}
                    />

                    <TextField
                      fullWidth
                      id="profile-newPassword"
                      name="newPassword"
                      label="Nueva Contraseña"
                      type={passwordVisibility.new ? 'text' : 'password'}
                      value={passwordData.newPassword}
                      onChange={(event) => handlePasswordChange('newPassword', event.target.value)}
                      error={!!errors.newPassword}
                      helperText={errors.newPassword}
                      disabled={isSavingPassword}
                      variant="outlined"
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <Lock sx={{ color: 'var(--text-secondary)' }} />
                          </InputAdornment>
                        ),
                        endAdornment: (
                          <InputAdornment position="end">
                            <IconButton
                              edge="end"
                              onClick={() => setPasswordVisibility((prev) => ({ ...prev, new: !prev.new }))}
                              disabled={isSavingPassword}
                              sx={{ color: 'var(--text-secondary)' }}
                            >
                              {passwordVisibility.new ? <VisibilityOff /> : <Visibility />}
                            </IconButton>
                          </InputAdornment>
                        ),
                      }}
                      sx={{
                        '& .MuiOutlinedInput-root': {
                          backgroundColor: 'var(--surface-primary)',
                          borderRadius: '0.5rem',
                          '& fieldset': {
                            borderColor: 'var(--border-primary)',
                          },
                          '& input': {
                            WebkitTextFillColor: 'var(--text-primary)',
                            color: 'var(--text-primary)',
                          },
                        },
                        '& .MuiFormLabel-root': {
                          color: 'var(--text-secondary)',
                        },
                        '& .MuiFormHelperText-root': {
                          color: 'var(--color-error)',
                          marginLeft: 0,
                        },
                      }}
                    />

                    <TextField
                      fullWidth
                      id="profile-confirmPassword"
                      name="confirmPassword"
                      label="Confirmar Nueva Contraseña"
                      type={passwordVisibility.confirm ? 'text' : 'password'}
                      value={passwordData.confirmPassword}
                      onChange={(event) => handlePasswordChange('confirmPassword', event.target.value)}
                      error={!!errors.confirmPassword}
                      helperText={errors.confirmPassword}
                      disabled={isSavingPassword}
                      variant="outlined"
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <Lock sx={{ color: 'var(--text-secondary)' }} />
                          </InputAdornment>
                        ),
                        endAdornment: (
                          <InputAdornment position="end">
                            <IconButton
                              edge="end"
                              onClick={() => setPasswordVisibility((prev) => ({ ...prev, confirm: !prev.confirm }))}
                              disabled={isSavingPassword}
                              sx={{ color: 'var(--text-secondary)' }}
                            >
                              {passwordVisibility.confirm ? <VisibilityOff /> : <Visibility />}
                            </IconButton>
                          </InputAdornment>
                        ),
                      }}
                      sx={{
                        '& .MuiOutlinedInput-root': {
                          backgroundColor: 'var(--surface-primary)',
                          borderRadius: '0.5rem',
                          '& fieldset': {
                            borderColor: 'var(--border-primary)',
                          },
                          '& input': {
                            WebkitTextFillColor: 'var(--text-primary)',
                            color: 'var(--text-primary)',
                          },
                        },
                        '& .MuiFormLabel-root': {
                          color: 'var(--text-secondary)',
                        },
                        '& .MuiFormHelperText-root': {
                          color: 'var(--color-error)',
                          marginLeft: 0,
                        },
                      }}
                    />
                  </Box>
                </Paper>
              ) : (
                <Paper
                  elevation={0}
                  sx={{
                    backgroundColor: 'var(--surface-secondary)',
                    border: '0.0625rem solid var(--border-primary)',
                    borderRadius: '0.5rem',
                    p: { xs: 1.5, sm: 2 },
                  }}
                >
                  <Typography
                    variant="body1"
                    sx={{
                      color: 'var(--text-primary)',
                      fontSize: { xs: '0.9rem', sm: '1rem' },
                      fontWeight: 500,
                      fontFamily: 'monospace',
                      letterSpacing: '0.1em',
                    }}
                  >
                    ••••••••
                  </Typography>
                </Paper>
              )}
            </Box>

            {userProfile.role === 'admin' && (
              <Box className="mb-4 sm:mb-6">
                <Typography variant="body2" sx={{ color: 'var(--text-secondary)', fontWeight: 600, mb: 1.5, fontSize: { xs: '0.875rem', sm: '0.9rem' } }}>
                  Tipo de Usuario
                </Typography>
                <Paper
                  elevation={0}
                  sx={{
                    backgroundColor: 'var(--accent-bg)',
                    border: '0.0625rem solid var(--accent-primary)',
                    borderRadius: '0.5rem',
                    p: { xs: 1.5, sm: 2 },
                  }}
                >
                  <Typography
                    variant="body1"
                    sx={{
                      color: 'var(--accent-primary)',
                      fontSize: { xs: '0.9rem', sm: '1rem' },
                      fontWeight: 600,
                    }}
                  >
                    Administrador
                  </Typography>
                </Paper>
              </Box>
            )}

            {userProfile.role !== 'admin' && (
              <>
                <Divider sx={{ bgcolor: 'var(--border-primary)', my: 3 }} />

                <Box sx={{ mb: { xs: 3, sm: 4 } }}>
                  <Typography
                    variant="body2"
                    sx={{
                      color: 'var(--text-secondary)',
                      fontWeight: 600,
                      fontSize: { xs: '0.875rem', sm: '0.9rem' },
                      mb: { xs: 2, sm: 2.5 },
                    }}
                  >
                    Plan de Entrenamientos
                  </Typography>
                  <Paper
                    elevation={0}
                    sx={{
                      backgroundColor: 'var(--surface-secondary)',
                      border: '0.0625rem solid var(--border-primary)',
                      borderRadius: '0.75rem',
                      p: { xs: 2, sm: 3 },
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexDirection: { xs: 'column', sm: 'row' }, gap: { xs: 2, sm: 0 } }}>
                      <Box sx={{ textAlign: { xs: 'center', sm: 'left' } }}>
                        <Typography variant="h6" sx={{ fontWeight: 600, color: 'var(--text-primary)', mb: 0.5, fontSize: { xs: '1.1rem', sm: '1.25rem' } }}>
                          Entrenamientos Semanales
                        </Typography>
                        <Typography variant="body2" sx={{ color: 'var(--text-secondary)', fontSize: { xs: '0.8rem', sm: '0.875rem' } }}>
                          Plan actual asignado
                        </Typography>
                      </Box>
                      <Box sx={{ textAlign: { xs: 'center', sm: 'right' } }}>
                        <Typography variant="h4" sx={{ fontWeight: 'bold', color: 'var(--accent-primary)', fontSize: { xs: '2rem', sm: '2.5rem' } }}>
                          {userProfile.weeklyLimit}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'var(--text-secondary)', fontSize: { xs: '0.7rem', sm: '0.75rem' } }}>
                          por semana
                        </Typography>
                      </Box>
                    </Box>
                  </Paper>
                </Box>

                <Divider sx={{ bgcolor: 'var(--border-primary)', my: 3 }} />

                <Box sx={{ mb: { xs: 3, sm: 4 } }}>
                  <Typography
                    variant="body2"
                    sx={{
                      color: 'var(--text-secondary)',
                      fontWeight: 600,
                      fontSize: { xs: '0.875rem', sm: '0.9rem' },
                      mb: { xs: 2, sm: 2.5 },
                    }}
                  >
                    Cronograma Asignado
                  </Typography>
                  <Paper
                    elevation={0}
                    sx={{
                      backgroundColor: 'var(--surface-secondary)',
                      border: '0.0625rem solid var(--border-primary)',
                      borderRadius: '0.75rem',
                      p: { xs: 2, sm: 3 },
                    }}
                  >
                    <Box sx={{ mb: { xs: 2, sm: 3 } }}>
                      <Typography variant="h6" sx={{ fontWeight: 600, color: 'var(--text-primary)', mb: 1, fontSize: { xs: '1.1rem', sm: '1.25rem' } }}>
                        Cronograma Semanal
                      </Typography>
                      <Typography variant="body2" sx={{ color: 'var(--text-secondary)', fontSize: { xs: '0.8rem', sm: '0.875rem' } }}>
                        Horarios asignados por día
                      </Typography>
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 2 } }}>
                      {Object.entries(userProfile.weeklySchedule)
                        .filter(([, timeSlot]) => timeSlot !== null)
                        .map(([day, timeSlot]) => (
                          <Paper
                            key={day}
                            elevation={0}
                            sx={{
                              p: { xs: 1.5, sm: 2 },
                              borderRadius: '0.5rem',
                              backgroundColor: 'var(--surface-primary)',
                              border: '0.0625rem solid var(--border-secondary)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              transition: 'all 0.2s ease-in-out',
                              '&:hover': {
                                backgroundColor: 'var(--surface-hover)',
                                borderColor: 'var(--border-primary)',
                              },
                            }}
                          >
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 1.5 } }}>
                              <CalendarToday sx={{ color: 'var(--accent-primary)', fontSize: { xs: 18, sm: 20 } }} />
                              <Typography variant="body1" sx={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: { xs: '0.9rem', sm: '1rem' } }}>
                                {day}
                              </Typography>
                            </Box>
                            <Paper
                              elevation={0}
                              sx={{
                                px: { xs: 1.5, sm: 2 },
                                py: { xs: 0.75, sm: 1 },
                                borderRadius: '0.375rem',
                                backgroundColor: 'var(--accent-bg)',
                                border: '0.0625rem solid var(--accent-primary)',
                              }}
                            >
                              <Typography variant="body2" sx={{ color: 'var(--accent-primary)', fontWeight: 600, fontSize: { xs: '0.8rem', sm: '0.875rem' } }}>
                                {timeSlot}
                              </Typography>
                            </Paper>
                          </Paper>
                        ))}
                    </Box>
                  </Paper>
                </Box>
              </>
            )}

            <Divider sx={{ bgcolor: 'var(--border-primary)', my: 3 }} />

            <Box sx={{ mt: 4, display: 'flex', justifyContent: 'center' }}>
              <Button
                variant="outlined"
                color="error"
                startIcon={isLoggingOut ? <CircularProgress color="inherit" size={16} /> : <Logout />}
                onClick={handleLogout}
                disabled={isLoggingOut}
                sx={{
                  minWidth: 200,
                  textTransform: 'none',
                  borderColor: 'var(--color-error)',
                }}
              >
                {isLoggingOut ? 'Cerrando sesión...' : 'Cerrar sesión'}
              </Button>
            </Box>
          </Box>
    </AppPageScaffold>
  );
}

export default ProfilePage;
