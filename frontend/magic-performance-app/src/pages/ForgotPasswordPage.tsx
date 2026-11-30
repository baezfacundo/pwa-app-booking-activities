import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Typography,
  Link,
  CircularProgress
} from '@mui/material';
import { Email, ArrowBack, Send } from '@mui/icons-material';
import { useTheme } from '../theme/ThemeProvider';
import AuthCardLayout from '../components/AuthCardLayout';
import AuthFormField from '../components/AuthFormField';
import PageToast from '../components/PageToast';
import { useToastNotification } from '../hooks/useToastNotification';
import type { ForgotPasswordForm, FormErrors } from '../interfaces/ForgotPasswordInterfaces';
import { consoleLog } from '../helpers/consoleLogger';
import { LogType, ROUTES } from '../helpers/constants';
import { getOptionalEmailValidationError, getEmailValidationError } from '../helpers/authValidation';

function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { currentTheme } = useTheme();
  
  const [formData, setFormData] = useState<ForgotPasswordForm>({
    email: ''
  });
  
  const [errors, setErrors] = useState<FormErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isEmailSent, setIsEmailSent] = useState(false);
  const { toast, showError, showSuccess, hideToast } = useToastNotification();

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    const emailError = getEmailValidationError(formData.email);
    if (emailError) {
      newErrors.email = emailError;
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (field: keyof ForgotPasswordForm) => (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const value = event.target.value;
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Limpiar errores cuando el usuario comience a escribir
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const handleEmailBlur = () => {
    setErrors(prev => ({ ...prev, email: getOptionalEmailValidationError(formData.email) || undefined }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    
    if (!validateForm()) return;
    
    setIsLoading(true);
    setErrors({});
    
    try {
      // Simular llamada a API para recuperación de contraseña
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Simular respuesta exitosa
      consoleLog(LogType.INFO, 'Password recovery request sent', { email: formData.email });
      setIsEmailSent(true);
      
    } catch (error) {
      consoleLog(LogType.ERROR, 'Error sending password recovery request', error);
      showError('Hubo un problema al enviar la solicitud. Por favor intenta nuevamente.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoBack = () => {
    navigate(ROUTES.LOGIN);
  };

  const handleResendEmail = async () => {
    setIsLoading(true);
    try {
      // Simular reenvío de email
      await new Promise(resolve => setTimeout(resolve, 1500));
      consoleLog(LogType.INFO, 'Password recovery email resent', { email: formData.email });
      showSuccess('Email reenviado correctamente.');
    } catch (error) {
      consoleLog(LogType.ERROR, 'Error resending recovery email', error);
      showError('No se pudo reenviar el email. Intenta nuevamente.');
    } finally {
      setIsLoading(false);
    }
  };

  if (isEmailSent) {
    return (
      <AuthCardLayout>
        <Box className="text-center">
                <Box 
                  className="mx-auto w-20 h-20 rounded-full flex items-center justify-center mb-6"
                  sx={{ 
                    backgroundColor: currentTheme.colors.primary,
                    boxShadow: 'var(--shadow-lg)'
                  }}
                >
                  <Email sx={{ color: 'var(--surface-primary)', fontSize: '2rem' }} />
                </Box>
                
                <Typography 
                  variant="h4" 
                  className="font-bold mb-4"
                  sx={{ 
                    color: 'var(--text-primary)',
                    fontWeight: 800
                  }}
                >
                  ¡Email enviado!
                </Typography>
                
                <Typography 
                  variant="body1" 
                  className="mb-6 leading-relaxed"
                  sx={{ color: 'var(--text-secondary)' }}
                >
                  Hemos enviado un enlace de recuperación de contraseña a{' '}
                  <strong style={{ color: currentTheme.colors.primary }}>{formData.email}</strong>
                  <br />
                  <br />
                  Revisa tu bandeja de entrada y sigue las instrucciones para restablecer tu contraseña.
                </Typography>
                
                <Box className="space-y-4">
                  <Button
                    variant="outlined"
                    fullWidth
                    onClick={handleResendEmail}
                    disabled={isLoading}
                    startIcon={isLoading ? <CircularProgress size={20} /> : <Send />}
                    sx={{
                      borderColor: currentTheme.colors.primary,
                      color: currentTheme.colors.primary,
                      borderRadius: '12px',
                      py: 1.5,
                      textTransform: 'none',
                      fontWeight: 'bold',
                      '&:hover': {
                        borderColor: currentTheme.colors.primary,
                        backgroundColor: `${currentTheme.colors.primary}10`,
                      }
                    }}
                  >
                    {isLoading ? 'Reenviando...' : 'Reenviar email'}
                  </Button>
                  
                  <Button
                    variant="text"
                    fullWidth
                    onClick={handleGoBack}
                    startIcon={<ArrowBack />}
                    sx={{ 
                      color: 'var(--text-secondary)',
                      textTransform: 'none',
                      borderRadius: '12px',
                      py: 1.5
                    }}
                  >
                    Volver al inicio de sesión
                  </Button>
                </Box>
        </Box>

        <PageToast toast={toast} onClose={hideToast} />
      </AuthCardLayout>
    );
  }

  return (
    <AuthCardLayout>
          <Box className="text-center mb-8">
            <Typography 
              variant="h3" 
              className="font-bold text-center mb-2"
              sx={{ 
                fontSize: { xs: '2rem', sm: '2.5rem' },
                fontWeight: 800,
                letterSpacing: '-0.025em',
                background: 'linear-gradient(135deg, #2A4D7A 0%, #AFCBDA 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text'
              }}
            >
              ¿Olvidaste tu contraseña?
            </Typography>
            <Typography 
              variant="body1"
              sx={{ color: 'var(--text-secondary)' }}
            >
              No te preocupes, te ayudaremos a recuperarla
            </Typography>
          </Box>

          <form onSubmit={handleSubmit} className="space-y-6">
            <AuthFormField
              id="forgot-email"
              name="email"
              label="Email"
              type="text"
              value={formData.email}
              onChange={handleInputChange('email')}
              onBlur={handleEmailBlur}
              error={!!errors.email}
              helperText={errors.email}
              disabled={isLoading}
              placeholder="tu@email.com"
              className="themed-input mb-4"
              startIcon={<Email sx={{ color: 'var(--text-secondary)' }} />}
            />

            <Button
              type="submit"
              fullWidth
              variant="outlined"
              size="large"
              disabled={isLoading}
              startIcon={isLoading ? <CircularProgress size={20} /> : <Send />}
              sx={{
                borderColor: currentTheme.colors.primary,
                color: currentTheme.colors.primary,
                borderRadius: '12px',
                py: 1.5,
                textTransform: 'none',
                fontWeight: 'bold',
                '&:hover': {
                  borderColor: currentTheme.colors.primary,
                  backgroundColor: `${currentTheme.colors.primary}10`,
                }
              }}
            >
              {isLoading ? 'Enviando...' : 'Enviar enlace de recuperación'}
            </Button>
          </form>

          <Box className="text-center mt-8">
            <Typography 
              variant="body2"
              sx={{ color: 'var(--text-secondary)' }}
            >
              ¿Recordaste tu contraseña?{' '}
              <Link
                component="button"
                type="button"
                onClick={handleGoBack}
                sx={{
                  color: currentTheme.colors.primary,
                  textDecoration: 'none',
                  fontWeight: 600,
                  '&:hover': {
                    textDecoration: 'underline',
                  },
                }}
              >
                Volver al inicio de sesión
              </Link>
            </Typography>
          </Box>
      

      <PageToast toast={toast} onClose={hideToast} />
    </AuthCardLayout>
  );
}

export default ForgotPasswordPage;