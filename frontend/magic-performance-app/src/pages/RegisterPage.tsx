import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Typography,
  Box,
  IconButton,
  CircularProgress,
} from '@mui/material';
import {
  Email,
  Lock,
  Visibility,
  VisibilityOff,
  Person,
  CalendarToday,
} from '@mui/icons-material';
import AppLogo from '../components/AppLogo';
import AuthCardLayout from '../components/AuthCardLayout';
import AuthFormField from '../components/AuthFormField';
import PageToast from '../components/PageToast';
import { consoleLog } from '../helpers/consoleLogger';
import { LogType, ROUTES } from '../helpers/constants';
import { useToastNotification } from '../hooks/useToastNotification';
import { userService } from '../services/userService';
import {
  getOptionalEmailValidationError,
  validateRegisterForm,
  type RegisterFormData,
} from '../helpers/authValidation';
import { getRegistrationErrorMessage } from '../helpers/authApiErrors';

function RegisterPage() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState<RegisterFormData>({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    birthDate: ''
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [shouldNavigateToLogin, setShouldNavigateToLogin] = useState(false);
  const { toast, showSuccess, showError, showWarning, hideToast } = useToastNotification(5000);
  const [errors, setErrors] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    birthDate: ''
  });

  const handleInputChange = (field: keyof typeof formData, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));

    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  const handleEmailBlur = () => {
    setErrors(prev => ({
      ...prev,
      email: getOptionalEmailValidationError(formData.email)
    }));
  };

  const validateForm = () => {
    const newErrors = validateRegisterForm(formData);

    setErrors(newErrors);
    return Object.values(newErrors).every(error => error === '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (validateForm()) {
      setIsRegistering(true);
      
      try {
        const createdUser = await userService.createUser({
          email: formData.email,
          password: formData.password,
          firstName: formData.firstName,
          lastName: formData.lastName,
          birthDate: formData.birthDate,
        });

        setShouldNavigateToLogin(createdUser.isActive);
        if (createdUser.isActive) {
          showSuccess('¡Cuenta creada exitosamente! Ya puedes iniciar sesión con tus credenciales.', { autoHideDuration: 5000 });
        } else {
          showWarning('Tu cuenta fue creada correctamente, pero está pendiente de aprobación. Intenta más tarde o contacta al profesor.', { autoHideDuration: 6000 });
        }
        setFormData({
          firstName: '',
          lastName: '',
          email: '',
          password: '',
          confirmPassword: '',
          birthDate: '',
        });
        consoleLog(LogType.INFO, 'Registration completed', { email: createdUser.email, isActive: createdUser.isActive });
      } catch (error: unknown) {
        consoleLog(LogType.ERROR, 'Error during registration', error);
        const errorMessage = getRegistrationErrorMessage(error);

        setShouldNavigateToLogin(false);
        showError(errorMessage, { autoHideDuration: 6000 });
      } finally {
        setIsRegistering(false);
      }
    }
  };

  const handleCloseToast = () => {
    hideToast();
    if (shouldNavigateToLogin) {
      setShouldNavigateToLogin(false);
      navigate(ROUTES.LOGIN);
    }
  };

  return (
    <AuthCardLayout
      containerClassName="animate-fade-in"
      cardClassName="themed-card glass-effect p-8 animate-slide-up"
    >
          {/* Header */}
          <Box className="text-center mb-8">
            <AppLogo size="large" />

            <Typography 
              variant="body1" 
              className="mt-6 mb-6 px-4" 
              style={{ 
                color: 'var(--text-secondary)', 
                lineHeight: 1.6
              }}
            >
              Hola, bienvenido a{' '}
              <span style={{
                fontWeight: 600,
                color: 'var(--accent-primary)'
              }}>
                Magic Performance
              </span>
              . Estás dando el primer paso para dar un salto en tu rendimiento.
            </Typography>
          </Box>

          {/* Registration Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* First Name Field */}
            <AuthFormField
              id="register-firstName"
              name="firstName"
              label="Nombre"
              value={formData.firstName}
              onChange={(e) => handleInputChange('firstName', e.target.value)}
              error={!!errors.firstName}
              helperText={errors.firstName}
              className="themed-input"
              startIcon={<Person sx={{ color: 'var(--text-secondary)' }} />}
            />

            {/* Last Name Field */}
            <AuthFormField
              id="register-lastName"
              name="lastName"
              label="Apellido"
              value={formData.lastName}
              onChange={(e) => handleInputChange('lastName', e.target.value)}
              error={!!errors.lastName}
              helperText={errors.lastName}
              className="themed-input"
              startIcon={<Person sx={{ color: 'var(--text-secondary)' }} />}
            />

            {/* Email Field */}
            <AuthFormField
              id="register-email"
              name="email"
              type="text"
              label="Correo Electrónico"
              value={formData.email}
              onChange={(e) => handleInputChange('email', e.target.value)}
              onBlur={handleEmailBlur}
              error={!!errors.email}
              helperText={errors.email}
              className="themed-input"
              startIcon={<Email sx={{ color: 'var(--text-secondary)' }} />}
            />

            {/* Birth Date Field */}
            <AuthFormField
              id="register-birthDate"
              name="birthDate"
              type="date"
              label="Fecha de Nacimiento"
              value={formData.birthDate}
              onChange={(e) => handleInputChange('birthDate', e.target.value)}
              error={!!errors.birthDate}
              helperText={errors.birthDate}
              className="themed-input"
              InputLabelProps={{
                shrink: true,
              }}
              startIcon={<CalendarToday sx={{ color: 'var(--text-secondary)' }} />}
            />

            {/* Password Field */}
            <AuthFormField
              id="register-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              label="Contraseña"
              value={formData.password}
              onChange={(e) => handleInputChange('password', e.target.value)}
              error={!!errors.password}
              helperText={errors.password}
              className="themed-input"
              startIcon={<Lock sx={{ color: 'var(--text-secondary)' }} />}
              endAdornment={(
                <IconButton
                  onClick={() => setShowPassword(!showPassword)}
                  sx={{ color: 'var(--text-secondary)' }}
                >
                  {showPassword ? <VisibilityOff /> : <Visibility />}
                </IconButton>
              )}
            />

            {/* Confirm Password Field */}
            <AuthFormField
              id="register-confirmPassword"
              name="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              label="Confirmar Contraseña"
              value={formData.confirmPassword}
              onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
              error={!!errors.confirmPassword}
              helperText={errors.confirmPassword}
              className="themed-input"
              startIcon={<Lock sx={{ color: 'var(--text-secondary)' }} />}
              endAdornment={(
                <IconButton
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  sx={{ color: 'var(--text-secondary)' }}
                >
                  {showConfirmPassword ? <VisibilityOff /> : <Visibility />}
                </IconButton>
              )}
            />

            {/* Register Button */}
            <Button
              type="submit"
              fullWidth
              variant="contained"
              size="large"
              disabled={isRegistering}
              startIcon={isRegistering ? <CircularProgress size={20} color="inherit" /> : null}
              className="themed-button-primary btn-magic py-3 font-semibold text-lg will-change-transform"
              sx={{
                borderRadius: '12px',
                textTransform: 'none',
                fontWeight: 'bold',
                color: '#000',
                boxShadow: 'var(--shadow-lg)',
                '&:hover': {
                  boxShadow: 'var(--effect-glow)',
                },
                '&:disabled': {
                  opacity: 0.7,
                  backgroundColor: 'var(--surface-secondary)'
                }
              }}
            >
              {isRegistering ? 'Creando cuenta...' : 'Crear Cuenta'}
            </Button>

            {/* Divider */}
            <Box className="flex items-center py-4">
              <div className="flex-1 h-px" style={{ background: 'var(--border-primary)' }}></div>
              <span className="px-4 text-sm" style={{ color: 'var(--text-secondary)' }}>o</span>
              <div className="flex-1 h-px" style={{ background: 'var(--border-primary)' }}></div>
            </Box>

            {/* Back to Login Button */}
            <Button
              fullWidth
              variant="outlined"
              size="large"
              onClick={() => navigate(ROUTES.LOGIN)}
              className="themed-button-secondary py-3 font-semibold text-lg will-change-transform"
              sx={{
                borderRadius: '12px',
                textTransform: 'none',
                borderWidth: '2px',
                '&:hover': {
                  borderWidth: '2px'
                }
              }}
            >
              Ya tengo cuenta - Iniciar Sesión
            </Button>
          </form>
      

      <PageToast toast={toast} onClose={handleCloseToast} />
    </AuthCardLayout>
  );
}

export default RegisterPage;