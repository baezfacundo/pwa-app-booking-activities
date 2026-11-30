import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Box } from '@mui/material';
import NotificationDrawer from './NotificationDrawer';
import BottomNavBar from './BottomNavBar';
import AppHeader from './AppHeader';
import { getBottomNavRoutes, ROUTES } from '../helpers/constants';
import { useAuth } from '../context/AuthContext';

interface AppLayoutProps {
  children: React.ReactNode;
}

function AppLayout({ children }: AppLayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [isNotificationDrawerOpen, setIsNotificationDrawerOpen] = useState(false);
  const bottomNavRoutes = getBottomNavRoutes(user?.role);

  // Determine current bottom nav value based on route
  const getCurrentNavValue = () => {
    const path = location.pathname;

    const exactIndex = bottomNavRoutes.indexOf(path as (typeof bottomNavRoutes)[number]);
    if (exactIndex >= 0) return exactIndex;

    if (path.startsWith(ROUTES.ADMIN)) {
      return user?.role === 'admin' ? bottomNavRoutes.indexOf(ROUTES.ADMIN) : 0;
    }

    return 0;
  };

  const handleBottomNavChange = (_event: React.SyntheticEvent, newValue: number) => {
    navigate(bottomNavRoutes[newValue]);
  };

  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: 'var(--bg-primary)' }}>
      {/* Header */}
      <AppHeader 
        unreadCount={0}
        onNotificationClick={() => setIsNotificationDrawerOpen(true)}
      />

      {/* Main Content */}
      <Box sx={{ pb: '3.5rem' }}> {/* Add padding bottom for bottom nav */}
        {children}
      </Box>

      {/* Bottom Navigation */}
      <BottomNavBar
        value={getCurrentNavValue()}
        onChange={handleBottomNavChange}
      />

      {/* Notification Drawer */}
      <NotificationDrawer
        isOpen={isNotificationDrawerOpen}
        onClose={() => setIsNotificationDrawerOpen(false)}
        notifications={[]}
      />
    </Box>
  );
}

export default AppLayout;