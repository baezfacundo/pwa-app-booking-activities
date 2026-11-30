import { Box, Typography } from '@mui/material';
import mpLogo from '../assets/mp-logo.png';

interface AppLogoProps {
  size?: 'small' | 'medium' | 'large' | 'extra-large';
  showImage?: boolean;
  showText?: boolean;
}

function AppLogo({ size = 'medium', showImage = true, showText = true }: AppLogoProps) {
  const getSizeStyles = () => {
    switch (size) {
      case 'small':
        return {
          fontSize: { xs: '1rem', sm: '1.2rem' },
          logoSize: { xs: 24, sm: 28 }
        };
      case 'large':
        return {
          fontSize: { xs: '1.8rem', sm: '2.5rem' },
          logoSize: { xs: 48, sm: 64 }
        };
      case 'extra-large':
        return {
          fontSize: { xs: '1.8rem', sm: '2.5rem' },
          logoSize: { xs: 120, sm: 160, md: 300 }
        };
      default: // medium
        return {
          fontSize: { xs: '1.2rem', sm: '1.5rem' },
          logoSize: { xs: 32, sm: 40 }
        };
    }
  };

  const { fontSize, logoSize } = getSizeStyles();

  // Para extra-large, usamos un layout vertical centrado
  if (size === 'extra-large') {
    return (
      <Box 
        sx={{ 
          display: 'flex', 
          flexDirection: 'column',
          alignItems: 'center', 
          textAlign: 'center'
        }}
      >
        {showImage && (
          <Box
            component="img"
            src={mpLogo}
            alt="Magic Performance Logo"
            sx={{
              width: logoSize,
              height: logoSize,
              objectFit: 'contain',
              transition: 'all 0.3s ease',
              filter: 'drop-shadow(0 0.25rem 0.75rem rgba(0, 0, 0, 0.15))'
            }}
          />
        )}
        {showText && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 1 }}>
            <Typography 
            variant="h2" 
            component="span" 
            sx={{ 
              fontWeight: 800,
              fontSize: fontSize,
              letterSpacing: '-0.025em',
              lineHeight: 1.2,
              color: 'var(--text-primary)'
            }}
          >
            Magic
          </Typography>
          <Typography 
            variant="h2" 
            component="span" 
            sx={{ 
              fontWeight: 800,
              fontSize: fontSize,
              letterSpacing: '-0.025em',
              lineHeight: 1.2,
              color: 'var(--accent-primary)'
            }}
          >
            Performance
          </Typography>
          </Box>
        )}
      </Box>
    );
  }

  return (
    <Box 
      sx={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: showImage ? 'flex-start' : 'center',
        width: showImage ? 'auto' : '100%',
        gap: { xs: 1, sm: 1.5 }
      }}
    >
      {showImage && (
        <Box
          component="img"
          src={mpLogo}
          alt="Magic Performance Logo"
          sx={{
            width: logoSize,
            height: logoSize,
            objectFit: 'contain',
            transition: 'all 0.3s ease'
          }}
        />
      )}
      {showText && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Typography 
            variant="h5" 
            component="span" 
            sx={{ 
              fontWeight: 'bold',
              fontSize: fontSize,
              color: 'var(--text-primary)'
            }}
          >
            Magic
          </Typography>
          <Typography 
            variant="h5" 
            component="span" 
            sx={{ 
              fontWeight: 'bold',
              fontSize: fontSize,
              color: 'var(--accent-primary)'
            }}
          >
            Performance
          </Typography>
        </Box>
      )}
    </Box>
  );
}

export default AppLogo;