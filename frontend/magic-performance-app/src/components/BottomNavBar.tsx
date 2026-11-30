import {
  BottomNavigation,
  BottomNavigationAction,
  Paper,
  Avatar
} from '@mui/material';
import {
  Home,
  DirectionsRun,
  Settings,
  AdminPanelSettings
} from '@mui/icons-material';
import type { BottomNavBarProps } from '../interfaces/NavigationInterfaces';
import { useAuth } from '../context/AuthContext';

function BottomNavBar({ value, onChange }: BottomNavBarProps) {
  const { user } = useAuth();
  const userDisplayName = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() || user?.email || 'Magic Performance';
  const showAdminNavigation = user?.role === 'admin';

  return (
    <Paper
      sx={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 1000,
        backgroundColor: 'var(--surface-primary)',
        backdropFilter: 'blur(0.625rem)',
        borderTop: '0.0625rem solid var(--border-primary)',
        boxShadow: 'var(--shadow-strong)',
        // Ensure the element stays at the bottom even with dynamic viewport changes
        transform: 'translateZ(0)',
        // Add safe area inset for PWA mode
        paddingBottom: 'calc(0px + env(safe-area-inset-bottom))'
      }}
      elevation={0}
    >
      <BottomNavigation
        value={value}
        onChange={onChange}
        showLabels={true}
        sx={{
          background: 'transparent',
          height: 'auto',
          minHeight: 'var(--app-bottom-nav-height)',
          '& .MuiBottomNavigationAction-root': {
            color: 'var(--text-muted)',
            minWidth: 0,
            padding: { xs: '0.375rem 0.5rem 0.5rem', lg: '0.25rem 0.5rem 0.375rem' },
            transition: 'all 0.2s ease-in-out',
            '& .MuiBottomNavigationAction-label': {
              fontSize: { xs: '0.75rem', lg: '0.6875rem' },
              fontWeight: 500,
              opacity: 0.8,
              transition: 'all 0.2s ease-in-out',
              '&.Mui-selected': {
                fontSize: { xs: '0.75rem', lg: '0.6875rem' },
                fontWeight: 600,
                opacity: 1,
              }
            },
            '&.Mui-selected': {
              color: 'var(--accent-primary)',
              transform: 'scale(1.05)',
              '& .MuiSvgIcon-root': {
                transform: 'scale(1.1)',
              },
              '& .MuiBottomNavigationAction-label': {
                color: 'var(--accent-primary)',
              }
            },
            '&:hover:not(.Mui-selected)': {
              color: 'var(--text-secondary)',
              transform: 'scale(1.02)',
              '& .MuiBottomNavigationAction-label': {
                opacity: 1,
              }
            },
            '& .MuiSvgIcon-root': {
              fontSize: { xs: '1.5rem', lg: '1.35rem' },
              transition: 'all 0.2s ease-in-out',
            },
            '& .MuiAvatar-root': {
              bgcolor: 'var(--text-muted)',
              transition: 'all 0.2s ease-in-out',
            },
            '&.Mui-selected .MuiAvatar-root': {
              bgcolor: 'var(--accent-primary)',
            }
          }
        }}
      >
        <BottomNavigationAction 
          label="Principal" 
          icon={<Home />}
        />
        <BottomNavigationAction 
          label="Actividades" 
          icon={<DirectionsRun />}
        />
        <BottomNavigationAction 
          label="Perfil" 
          icon={
            <Avatar
              src={user?.avatarUrl || undefined}
              alt={userDisplayName}
              sx={{
                width: 24,
                height: 24,
                color: 'var(--button-text)',
                fontSize: '0.75rem',
                fontWeight: 'bold',
              }}
            />
          }
        />
        <BottomNavigationAction 
          label="Ajustes" 
          icon={<Settings />}
        />
        {showAdminNavigation && (
          <BottomNavigationAction 
            label="Admin" 
            icon={<AdminPanelSettings />}
          />
        )}
      </BottomNavigation>
    </Paper>
  );
}

export default BottomNavBar;