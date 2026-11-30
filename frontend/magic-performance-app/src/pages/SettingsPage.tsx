import { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Switch,
  FormControlLabel,
  Divider,
  Button,
  ButtonGroup,
  Alert,
} from '@mui/material';
import {
  Settings,
  LightMode,
  DarkMode,
  Notifications,
  NotificationsOff,
  Palette,
} from '@mui/icons-material';
import PageHeroHeader, { PageHeroIcon } from '../components/PageHeroHeader';
import AppPageScaffold from '../components/AppPageScaffold';
import { useTheme } from '../theme/ThemeProvider';
import settingsService from '../services/settingsService';
import { pushNotificationService } from '../services/pushNotificationService';
import AppLogo from '../components/AppLogo';
import { consoleLog } from '../helpers/consoleLogger';
import { LogType } from '../helpers/constants';

function SettingsPage() {
  const { isDarkMode, setTheme } = useTheme();
  const appVersion = __APP_VERSION__;
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notifError, setNotifError] = useState<string | null>(null);
  const [notifUnsupported, setNotifUnsupported] = useState(false);
  const notificationToggleDisabled = notifUnsupported || (permission === 'denied' && !notificationsEnabled);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        setIsLoading(true);
        setLoadError(null);

        // Check if running in browser environment
        if (typeof window === 'undefined') {
          return;
        }

        setNotifUnsupported(!pushNotificationService.isSupported());

        // Load settings safely
        const settings = settingsService.loadSettings();
        
        // Set notification states
        setPermission(settings.notificationPermission);
        setNotificationsEnabled(settings.notificationsEnabled);
        
      } catch (err) {
        consoleLog(LogType.ERROR, 'Error loading settings', err);
        setLoadError('Error al cargar la configuración');
      } finally {
        setIsLoading(false);
      }
    };

    loadSettings();
  }, []);

  const handleNotificationToggle = async () => {
    try {
      setNotifError(null);

      if (!pushNotificationService.isSupported()) {
        setNotifUnsupported(true);
        consoleLog(LogType.WARN, 'Push notifications are not supported in this browser');
        return;
      }

      if (!notificationsEnabled) {
        // Permission already denied — alert is already visible in the card
        if (permission === 'denied') {
          return;
        }

        // Request permission if not yet decided
        if (permission === 'default') {
          const newPermission = await Notification.requestPermission();
          setPermission(newPermission);
          settingsService.setNotificationPermission(newPermission);

          if (newPermission !== 'granted') {
            return;
          }
        }

        // Permission is granted — subscribe
        setNotificationsEnabled(true);
        settingsService.setNotificationsEnabled(true);

        const subscribed = await pushNotificationService.subscribe();
        if (!subscribed) {
          setNotificationsEnabled(false);
          settingsService.setNotificationsEnabled(false);
          setNotifError('No se pudo activar las notificaciones push. Intenta nuevamente.');
        }
      } else {
        // Disable notifications and unsubscribe from push
        const unsubscribed = await pushNotificationService.unsubscribe();
        if (unsubscribed) {
          setNotificationsEnabled(false);
          settingsService.setNotificationsEnabled(false);
        } else {
          setNotifError('No se pudo desactivar las notificaciones push. Intenta nuevamente.');
        }
      }
    } catch (err) {
      consoleLog(LogType.ERROR, 'Error handling notification toggle', err);
      setNotifError('Ocurrió un error inesperado. Intenta nuevamente.');
    }
  };

  // Early return for loading state
  if (isLoading) {
    return (
      <Box sx={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        minHeight: '60vh' 
      }}>
        <Typography>Cargando configuración...</Typography>
      </Box>
    );
  }

  // Early return only for settings load failure
  if (loadError) {
    return (
      <Box sx={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        minHeight: '60vh',
        flexDirection: 'column',
        gap: 2
      }}>
        <Typography color="error">{loadError}</Typography>
        <Button 
          onClick={() => window.location.reload()} 
          variant="contained"
        >
          Recargar
        </Button>
      </Box>
    );
  }

  return (
    <AppPageScaffold
      pageClassName="app-page-shell"
      pageSx={{ px: { xs: 1, sm: 2 } }}
      containerSx={{ maxWidth: '1200px', margin: '0 auto' }}
      cardClassName="app-page-card"
      cardSx={{ borderRadius: '24px', padding: { xs: 2, sm: 3 } }}
    >

          <PageHeroHeader
            sx={{ mb: { xs: 4, lg: 3 } }}
            hero={(
              <PageHeroIcon
                sx={{
                  bgcolor: 'var(--icon-container-bg)',
                  border: '2px solid var(--icon-container-border)',
                  boxShadow: 'var(--icon-container-shadow)',
                }}
              >
                <Settings sx={{ fontSize: { xs: 32, sm: 36, lg: 34 }, color: 'var(--icon-accent)' }} />
              </PageHeroIcon>
            )}
            title="Configuración"
            subtitle={(
              <>
                Personaliza tu experiencia en{' '}
                <Box component="span" sx={{ display: 'inline-flex', alignItems: 'baseline' }}>
                  <AppLogo size="small" showImage={false} />
                </Box>
              </>
            )}
          />

        {/* Settings Cards */}
        <Box sx={{ 
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' },
          gap: { xs: 2, sm: 3 },
          mb: 4
        }}>
          {/* Theme Settings Card */}
          <Card
            sx={{
              backgroundColor: 'var(--surface-primary)',
              border: '1px solid var(--border-primary)',
              borderRadius: '16px',
              transition: 'all 0.3s ease',
              '&:hover': {
                borderColor: 'var(--border-accent)',
                transform: 'translateY(-2px)',
              }
            }}
          >
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
                <Palette sx={{ color: 'var(--text-accent)', fontSize: '1.5rem' }} />
                <Typography 
                  variant="h6" 
                  sx={{
                    color: 'var(--text-primary)',
                    fontWeight: 600
                  }}
                >
                  Apariencia
                </Typography>
              </Box>
              
              <Typography 
                variant="body2" 
                sx={{ 
                  color: 'var(--text-secondary)',
                  mb: { xs: 1, sm: 2 },
                  fontSize: { xs: '0.8rem', sm: '0.875rem' }
                }}
              >
                Selecciona el tema que prefieras para tu experiencia
              </Typography>

              <ButtonGroup 
                fullWidth 
                variant="outlined"
                sx={{
                  mt: { xs: 1.5, sm: 2 },
                  '& .MuiButton-root': {
                    borderColor: 'var(--border-primary)',
                    color: 'var(--text-secondary)',
                    padding: { xs: '8px 12px', sm: '12px 24px' },
                    textTransform: 'none',
                    fontSize: { xs: '0.85rem', sm: '1rem' },
                    transition: 'all 0.3s ease',
                    minWidth: 0,
                    whiteSpace: 'nowrap'
                  },
                  '& .MuiButton-root:hover': {
                    backgroundColor: 'var(--surface-secondary)',
                    borderColor: 'var(--border-accent)',
                  },
                  '& .MuiButton-root.Mui-disabled': {
                    backgroundColor: 'var(--color-primary)',
                    color: '#ffffff',
                    borderColor: 'var(--color-primary)',
                    fontWeight: '600',
                  },
                  '& .MuiSvgIcon-root': {
                    fontSize: { xs: '18px', sm: '24px' }
                  }
                }}
              >
                <Button
                  startIcon={<LightMode />}
                  disabled={!isDarkMode}
                  onClick={() => {
                    setTheme('light');
                    settingsService.setTheme('light');
                  }}
                >
                  Tema Claro
                </Button>
                <Button
                  startIcon={<DarkMode />}
                  disabled={isDarkMode}
                  onClick={() => {
                    setTheme('dark');
                    settingsService.setTheme('dark');
                  }}
                >
                  Tema Oscuro
                </Button>
              </ButtonGroup>
            </CardContent>
          </Card>

          {/* Notifications Settings Card */}
          <Card
            sx={{
              backgroundColor: 'var(--surface-primary)',
              border: '1px solid var(--border-primary)',
              borderRadius: '16px',
              transition: 'all 0.3s ease',
              '&:hover': {
                borderColor: 'var(--border-accent)',
                transform: 'translateY(-2px)',
              }
            }}
          >
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                {notificationsEnabled ? (
                  <Notifications sx={{ fontSize: 32, color: '#60a5fa', mr: 2 }} />
                ) : (
                  <NotificationsOff sx={{ fontSize: 32, color: 'var(--text-muted)', mr: 2 }} />
                )}
                <Typography 
                  variant="h6" 
                  sx={{ 
                    color: 'var(--text-primary)',
                    fontWeight: 600
                  }}
                >
                  Notificaciones
                </Typography>
              </Box>
              
              <Typography 
                variant="body2" 
                sx={{ 
                  color: 'var(--text-secondary)',
                  mb: 2
                }}
              >
                Recibe notificaciones sobre tus entrenamientos, recordatorios y novedades
              </Typography>
              
              <Divider sx={{ borderColor: 'var(--border-primary)', mb: 3 }} />
              
              <FormControlLabel
                control={
                  <Switch
                    checked={notificationsEnabled}
                    onChange={handleNotificationToggle}
                    disabled={notificationToggleDisabled}
                    sx={{
                      '& .MuiSwitch-switchBase.Mui-checked': {
                        color: 'var(--accent-primary)',
                      },
                      '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': {
                        backgroundColor: 'var(--accent-primary)',
                        opacity: 0.3,
                      },
                      '& .MuiSwitch-track': {
                        backgroundColor: 'var(--border-secondary)',
                      },
                    }}
                  />
                }
                label={
                  <Typography sx={{ color: 'var(--text-primary)' }}>
                    {notificationsEnabled ? 'Activadas' : 'Desactivadas'}
                  </Typography>
                }
              />

              {notifUnsupported && (
                <Typography variant="caption" sx={{ display: 'block', mt: 1, color: 'var(--text-muted)' }}>
                  La opción está deshabilitada porque este navegador no soporta notificaciones push.
                </Typography>
              )}
              
              {notifUnsupported && (
                <Alert
                  severity="info"
                  sx={{
                    mt: 2,
                    backgroundColor: 'var(--surface-secondary)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border-secondary)',
                    '& .MuiAlert-icon': { color: 'var(--text-primary)' }
                  }}
                >
                  Las notificaciones push no están disponibles en este navegador.
                  Instalá la app desde el navegador para activarlas.
                </Alert>
              )}

              {permission === 'denied' && (
                <Alert 
                  severity="warning" 
                  sx={{ 
                    mt: 2, 
                    backgroundColor: 'var(--color-warning)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border-secondary)',
                    boxShadow: 'var(--shadow-soft)',
                    '& .MuiAlert-icon': {
                      color: 'var(--text-primary)',
                    }
                  }}
                >
                  <strong>Notificaciones bloqueadas</strong><br/>
                  Para reactivarlas:
                  <br/>• Chrome/Edge: Haz clic en el icono de candado → Notificaciones → Permitir
                  <br/>• Firefox: Haz clic en el icono de escudo → Permisos → Notificaciones
                  <br/>• Safari: Preferencias → Sitios web → Notificaciones
                </Alert>
              )}

              {notifError && (
                <Alert
                  severity="error"
                  onClose={() => setNotifError(null)}
                  sx={{
                    mt: 2,
                    backgroundColor: 'var(--surface-secondary)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border-secondary)',
                    '& .MuiAlert-icon': { color: 'var(--text-primary)' }
                  }}
                >
                  {notifError}
                </Alert>
              )}
            </CardContent>
          </Card>
        </Box>

        <Box
          sx={{
            display: 'flex',
            justifyContent: 'center',
            mt: { xs: 1, sm: 2 },
            pt: 2,
            borderTop: '1px solid var(--border-primary)',
          }}
        >
          <Typography
            variant="caption"
            sx={{
              color: 'var(--text-muted)',
              letterSpacing: '0.02em',
              textAlign: 'center',
            }}
          >
            Versión v{appVersion}
          </Typography>
        </Box>

    </AppPageScaffold>
  );
}

export default SettingsPage;
