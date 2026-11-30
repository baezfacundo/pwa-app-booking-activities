import { Box, Typography, Button } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { Refresh, Home, SentimentVeryDissatisfied } from '@mui/icons-material';
import AppLogo from '../components/AppLogo';
import AppPageScaffold from '../components/AppPageScaffold';

interface ErrorPageProps {
  title?: string;
  message?: string;
  showRefresh?: boolean;
  onRefresh?: () => void;
}

function ErrorPage({ 
  title = "¡Ups... algo salió mal!", 
  message = "Parece que algo no está funcionando como debería. ¡Pero no te preocupes, estamos trabajando en ello!",
  showRefresh = true,
  onRefresh
}: ErrorPageProps) {
  const navigate = useNavigate();

  const handleRefresh = () => {
    if (onRefresh) {
      onRefresh();
    } else {
      window.location.reload();
    }
  };

  const handleGoHome = () => {
    navigate('/');
  };

  return (
    <AppPageScaffold
      pageClassName="px-4"
      pageSx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      containerClassName="max-w-2xl mx-auto"
      containerSx={{ position: 'relative' }}
      cardClassName="themed-card glass-effect animate-fade-in"
      cardSx={{
        padding: { xs: 3, sm: 4, md: 6 },
        textAlign: 'center',
        position: 'relative',
        overflow: 'hidden',
      }}
    >

          {/* Efecto de fondo sutil */}
          <Box
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'linear-gradient(135deg, transparent 0%, var(--color-primary-alpha-5) 50%, transparent 100%)',
              opacity: 0.3,
              pointerEvents: 'none'
            }}
          />

          {/* Contenido principal */}
          <Box sx={{ position: 'relative', zIndex: 1 }}>
            {/* Logo con animación divertida */}
            <Box 
              className="animate-float"
              sx={{ 
                mb: 3,
                '&:hover': {
                  transform: 'scale(1.05)',
                  transition: 'transform 0.3s ease-in-out'
                }
              }}
            >
              <AppLogo size="large" />
            </Box>

            {/* Icono de error divertido */}
            <Box sx={{ mb: 3 }}>
              <SentimentVeryDissatisfied 
                sx={{ 
                  fontSize: { xs: 60, sm: 80 },
                  color: 'var(--text-secondary)',
                  opacity: 0.7,
                  animation: 'float 3s ease-in-out infinite'
                }} 
              />
            </Box>

            {/* Título del error */}
            <Typography
              variant="h3"
              component="h1"
              className="themed-typography-primary"
              sx={{
                fontSize: { xs: '1.8rem', sm: '2.5rem', md: '3rem' },
                fontWeight: 700,
                mb: 2,
                background: 'linear-gradient(135deg, var(--text-primary), var(--color-primary))',
                backgroundClip: 'text',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                textShadow: 'none',
                lineHeight: 1.2
              }}
            >
              {title}
            </Typography>

            {/* Mensaje descriptivo */}
            <Typography
              variant="body1"
              className="themed-typography-secondary"
              sx={{
                fontSize: { xs: '1rem', sm: '1.1rem' },
                mb: 4,
                maxWidth: '90%',
                mx: 'auto',
                lineHeight: 1.6
              }}
            >
              {message}
            </Typography>

            {/* Mensaje divertido adicional */}
            <Typography
              variant="body2"
              className="themed-typography-muted"
              sx={{
                fontSize: { xs: '0.875rem', sm: '1rem' },
                mb: 4,
                fontStyle: 'italic',
                opacity: 0.8
              }}
            >
              💡 Mientras tanto, ¿qué tal si tomas un café? ☕
            </Typography>

            {/* Botones de acción */}
            <Box 
              sx={{ 
                display: 'flex', 
                gap: 2, 
                justifyContent: 'center',
                flexWrap: 'wrap'
              }}
            >
              {showRefresh && (
                <Button
                  variant="contained"
                  startIcon={<Refresh />}
                  onClick={handleRefresh}
                  className="animate-slide-up"
                  sx={{
                    backgroundColor: 'var(--color-primary)',
                    color: 'var(--text-on-primary)',
                    borderRadius: '0.75rem',
                    px: 3,
                    py: 1.5,
                    fontSize: '1rem',
                    fontWeight: 600,
                    textTransform: 'none',
                    transition: 'all 0.3s ease-in-out',
                    '&:hover': {
                      backgroundColor: 'var(--color-primary-dark)',
                      transform: 'translateY(-2px)',
                      boxShadow: '0 4px 20px rgba(0,0,0,0.2)'
                    }
                  }}
                >
                  Intentar de nuevo
                </Button>
              )}

              <Button
                variant="outlined"
                startIcon={<Home />}
                onClick={handleGoHome}
                className="animate-slide-up"
                sx={{
                  borderColor: 'var(--border-accent)',
                  color: 'var(--text-primary)',
                  borderRadius: '0.75rem',
                  px: 3,
                  py: 1.5,
                  fontSize: '1rem',
                  fontWeight: 600,
                  textTransform: 'none',
                  transition: 'all 0.3s ease-in-out',
                  '&:hover': {
                    borderColor: 'var(--color-primary)',
                    backgroundColor: 'var(--color-primary-alpha-10)',
                    transform: 'translateY(-2px)',
                    boxShadow: '0 4px 20px rgba(0,0,0,0.1)'
                  }
                }}
              >
                Ir al inicio
              </Button>
            </Box>

            {/* Información técnica opcional */}
            <Typography
              variant="caption"
              className="themed-typography-muted"
              sx={{
                fontSize: '0.75rem',
                mt: 4,
                opacity: 0.6,
                display: 'block'
              }}
            >
              Si el problema persiste, contacta al soporte técnico
            </Typography>
          </Box>


        {/* Elemento decorativo flotante */}
        <Box
          sx={{
            position: 'absolute',
            top: '20%',
            left: '10%',
            width: 20,
            height: 20,
            borderRadius: '50%',
            backgroundColor: 'var(--color-primary-alpha-20)',
            animation: 'float 4s ease-in-out infinite',
            animationDelay: '1s',
            zIndex: 0
          }}
        />
        
        <Box
          sx={{
            position: 'absolute',
            bottom: '30%',
            right: '15%',
            width: 15,
            height: 15,
            borderRadius: '50%',
            backgroundColor: 'var(--color-secondary-alpha-20)',
            animation: 'float 5s ease-in-out infinite',
            animationDelay: '2s',
            zIndex: 0
          }}
        />
    </AppPageScaffold>
  );
}

export default ErrorPage;