import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Box,
  Typography,
  IconButton
} from '@mui/material';
import {
  Visibility,
  VisibilityOff,
  Email,
  Lock
} from '@mui/icons-material';
import AppLogo from '../components/AppLogo';
import AuthCardLayout from '../components/AuthCardLayout';
import AuthFormField from '../components/AuthFormField';
import PageToast from '../components/PageToast';
import { useToastNotification } from '../hooks/useToastNotification';
import { userService } from '../services/userService';
import { useAuth } from '../context/AuthContext';
import { ROUTES } from '../helpers/constants';
import {
  getOptionalEmailValidationError,
  getPasswordMinLengthValidationError,
  validateLoginForm,
} from '../helpers/authValidation';
import { getLoginErrorMessage } from '../helpers/authApiErrors';

function LoginPage() {
  const navigate = useNavigate();
  const { setAuthenticatedUser } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { toast, showError, hideToast } = useToastNotification();

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setEmail(value);
    hideToast();
  };

  const handleEmailBlur = () => {
    setEmailError(getOptionalEmailValidationError(email));
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setPassword(value);
    hideToast();
  };

  const handlePasswordBlur = () => {
    setPasswordError(password ? getPasswordMinLengthValidationError(password, 6) : '');
  };

  const handleLogin = async () => {
    const { emailError: nextEmailError, passwordError: nextPasswordError } = validateLoginForm(email, password);
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);

    if (!nextEmailError && !nextPasswordError) {
      setIsLoading(true);
      hideToast();
      
      try {
        // Call login API with email and password
        // Token will be automatically stored in httpOnly cookie by browser
        const user = await userService.loginUser({
          email,
          password: password
        });
        setAuthenticatedUser(user);
        
        // After successful login, navigate based on role
        navigate(user.role === 'admin' ? ROUTES.ADMIN_HOME : ROUTES.HOME);
      } catch (error: unknown) {
        console.error('Login error:', error);
        showError(getLoginErrorMessage(error));
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await handleLogin();
  };

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  return (
    <AuthCardLayout cardSx={{ border: '0.0625rem solid var(--border-primary)' }}>
          {/* Logo/Title */}
          <Box className="text-center mb-6">
            <AppLogo size="extra-large" showText={false} />
            <Typography 
              variant="body1" 
              style={{ color: 'var(--text-secondary)', marginTop: 8 }}
            >
              Inicia sesión para continuar
            </Typography>
          </Box>
          {/* Login Form */}
          <Box component="form" onSubmit={handleSubmit} className="space-y-6">
            {/* Email Field */}
            <AuthFormField
              id="login-email"
              name="email"
              type="email"
              label="Email"
              value={email}
              onChange={handleEmailChange}
              onBlur={handleEmailBlur}
              error={!!emailError}
              helperText={emailError}
              className="themed-input mb-4"
              startIcon={<Email sx={{ color: 'var(--text-secondary)' }} />}
            />

            {/* Password Field */}
            <AuthFormField
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              label="Contraseña"
              value={password}
              onChange={handlePasswordChange}
              onBlur={handlePasswordBlur}
              error={!!passwordError}
              helperText={passwordError}
              className="themed-input mb-6"
              startIcon={<Lock sx={{ color: 'var(--text-secondary)' }} />}
              endAdornment={(
                <IconButton
                  aria-label="toggle password visibility"
                  onClick={togglePasswordVisibility}
                  edge="end"
                  sx={{ color: 'var(--text-secondary)' }}
                >
                  {showPassword ? <VisibilityOff /> : <Visibility />}
                </IconButton>
              )}
            />

            {/* Login Button */}
            <Button
              fullWidth
              type="submit"
              variant="contained"
              size="large"
              disabled={isLoading}
              className="themed-button-primary btn-magic py-3 mt-6 font-semibold text-lg will-change-transform"
              sx={{
                textTransform: 'none',
                borderRadius: '12px',
                color: '#000',
                boxShadow: 'var(--shadow-lg)'
              }}
            >
              {isLoading ? 'Iniciando sesión...' : 'Iniciar Sesión'}
            </Button>

            {/* Forgot Password Link
            <Box className="text-center mt-4">
              <Link
                component="button"
                type="button"
                onClick={() => navigate('/forgot-password')}
                className="text-sm transition-colors duration-300"
                sx={{ 
                  color: 'var(--text-secondary)',
                  textDecoration: 'none'
                }}
              >
                ¿Olvidaste tu contraseña?
              </Link>
            </Box> */}

            {/* Divider 
            <Box className="flex items-center my-6">
              <div className="flex-1 h-px" style={{ background: 'var(--border-primary)' }}></div>
              <span className="px-4 text-sm" style={{ color: 'var(--text-secondary)' }}>o</span>
              <div className="flex-1 h-px" style={{ background: 'var(--border-primary)' }}></div>
            </Box>

            <Button
              fullWidth
              variant="outlined"
              size="large"
              onClick={() => navigate('/register')}
              className="themed-button-secondary py-3 font-semibold text-lg will-change-transform"
              sx={{
                textTransform: 'none',
                borderRadius: '12px',
                borderWidth: '2px'
              }}
            >
              Crear Cuenta Nueva
            </Button>*/}
          </Box>
      

      <PageToast toast={toast} onClose={hideToast} />
    </AuthCardLayout>
  );
}

export default LoginPage;