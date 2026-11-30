import {
  AppBar,
  Toolbar,
  Badge,
  IconButton,
  Box
} from '@mui/material';
import { Notifications } from '@mui/icons-material';
import type { AppHeaderProps } from '../interfaces/AppHeaderInterfaces';
import AppLogo from './AppLogo';

function AppHeader({ unreadCount, onNotificationClick }: AppHeaderProps) {
  return (
    <AppBar 
      position="static" 
      elevation={0}
      sx={{
        backgroundColor: 'var(--surface-primary)',
        backdropFilter: 'blur(0.625rem)',
        border: 'none',
        borderBottom: '0.0625rem solid var(--border-primary)',
        transition: 'var(--transition-theme)'
      }}
    >
      <Toolbar
        className="px-4"
        sx={{
          minHeight: 'var(--app-header-height)',
          py: { xs: 1, lg: 0.5 },
        }}
      >
        {/* Logo/Title */}
        <Box sx={{ flexGrow: 1 }}>
          <AppLogo size="medium" showImage={true} showText={true} />
        </Box>
        
        {/* Right side icons */}
        <Box className="flex items-center space-x-3">
          {/* Notifications Badge */}
          <IconButton
            size="large"
            aria-label="notifications"
            sx={{ 
              color: 'var(--text-primary)',
              p: { xs: 1.5, lg: 1 },
              '&:hover': { color: 'var(--accent-primary)' },
              transition: 'color 0.3s ease'
            }}
            onClick={onNotificationClick}
          >
            <Badge 
              badgeContent={unreadCount} 
              sx={{
                '& .MuiBadge-badge': {
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--button-text)',
                  fontWeight: 'bold'
                }
              }}
            >
              <Notifications />
            </Badge>
          </IconButton>
        </Box>
      </Toolbar>
    </AppBar>
  );
}

export default AppHeader;