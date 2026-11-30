import { IconButton } from '@mui/material';
import { LightMode, DarkMode } from '@mui/icons-material';
import { useTheme } from '../theme/ThemeProvider';

function ThemeToggle() {
  const { isDarkMode, toggleTheme } = useTheme();

  return (
    <IconButton
      onClick={toggleTheme}
      className="transition-all duration-300 hover:scale-110"
      sx={{
        color: 'var(--text-primary)',
        bgcolor: 'var(--surface-glass)',
        backdropFilter: 'blur(10px)',
        border: '1px solid var(--border-primary)',
        '&:hover': {
          bgcolor: 'var(--surface-primary)',
          boxShadow: 'var(--effect-glow)',
        },
      }}
      title={isDarkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
    >
      {isDarkMode ? <LightMode /> : <DarkMode />}
    </IconButton>
  );
}

export default ThemeToggle;