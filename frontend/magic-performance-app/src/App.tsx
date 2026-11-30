import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { useCallback, useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { Notifications, ErrorOutline, Celebration } from '@mui/icons-material';
import { ThemeProvider } from './theme/ThemeProvider'; // Vuelto al original con mejoras iOS
import { AUTH_PAGES, ROUTES, getBottomNavRoutes, NOTIFICATION_TYPES, SW_MESSAGE_TYPES } from './helpers/constants';
import { formatDateAsLocalIso } from './helpers/dayUtils';
import LoginPage from './pages/LoginPage';
// import RegisterPage from './pages/RegisterPage';
// import ForgotPasswordPage from './pages/ForgotPasswordPage';
import HomePage from './pages/HomePage';
import AdminPage from './pages/AdminPage';
import AdminHomePage from './pages/AdminHomePage';
import UserManagementPage from './pages/UserManagementPage';
import ScheduleManagementPage from './pages/ScheduleManagementPage';
import ActivityPage from './pages/ActivityPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import NotificationDrawer from './components/NotificationDrawer';
import BottomNavBar from './components/BottomNavBar';
import AppHeader from './components/AppHeader';
import InstallPWABanner from './components/InstallPWABanner';
import PWABadge from './PWABadge.tsx';
import SplashScreen from './components/SplashScreen';
import { AuthProvider, useAuth } from './context/AuthContext';
import { notificationsService, type ApiNotification } from './services/notificationsService';
import type { Notification } from './interfaces/NotificationInterfaces';

interface RouteGuardProps {
  children: React.ReactElement;
}

const NOTIFICATION_REFRESH_INTERVAL_MS = 60_000;

function getAuthenticatedLandingPath(role?: string): string {
  return role === 'admin' ? ROUTES.ADMIN_HOME : ROUTES.HOME;
}

function ProtectedRoute({ children }: RouteGuardProps) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} replace state={{ from: location.pathname }} />;
  }

  return children;
}

function AdminRoute({ children }: RouteGuardProps) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} replace state={{ from: location.pathname }} />;
  }

  if (user?.role !== 'admin') {
    return <Navigate to={ROUTES.HOME} replace />;
  }

  return children;
}

function GuestRoute({ children }: RouteGuardProps) {
  const { isAuthenticated, user } = useAuth();

  if (isAuthenticated) {
    return <Navigate to={getAuthenticatedLandingPath(user?.role)} replace />;
  }

  return children;
}

function AppContent() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user } = useAuth();
  const [isNotificationDrawerOpen, setIsNotificationDrawerOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const authenticatedLandingPath = getAuthenticatedLandingPath(user?.role);
  const bottomNavRoutes = getBottomNavRoutes(user?.role);

  // Check if we're on auth pages (no navigation needed)
  const isAuthPage = AUTH_PAGES.some((route) => route === location.pathname);

  // Determine current bottom nav value based on route
  const getCurrentNavValue = () => {
    const path = location.pathname;

    if (path.startsWith(ROUTES.ADMIN)) {
      return user?.role === 'admin' ? bottomNavRoutes.indexOf(ROUTES.ADMIN) : 0;
    }

    const currentIndex = bottomNavRoutes.indexOf(path as (typeof bottomNavRoutes)[number]);
    return currentIndex >= 0 ? currentIndex : 0;
  };

  const handleBottomNavChange = (_event: React.SyntheticEvent, newValue: number) => {
    navigate(bottomNavRoutes[newValue]);
  };

  const toNotificationItem = useCallback((entry: ApiNotification): Notification => {
    const createdAtDate = new Date(entry.createdAt);
    const time = Number.isNaN(createdAtDate.getTime())
      ? entry.createdAt
      : createdAtDate.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });

    const normalizedType = entry.type.toLowerCase();
    const icon = (() => {
      if (normalizedType === NOTIFICATION_TYPES.CANCEL) {
        return ErrorOutline;
      }

      if (normalizedType === NOTIFICATION_TYPES.EXTRA_CLASS) {
        return Celebration;
      }

      return Notifications;
    })();

    return {
      id: entry.id,
      message: entry.message,
      time,
      icon,
      type: normalizedType,
    };
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const date = formatDateAsLocalIso(new Date());
      const data = await notificationsService.getNotificationsByDate(date);
      setNotifications(data.map(toNotificationItem));
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
      setNotifications([]);
    }
  }, [toNotificationItem]);

  useEffect(() => {
    if (!isAuthenticated || isAuthPage) {
      setNotifications([]);
      return;
    }

    fetchNotifications();
  }, [fetchNotifications, isAuthenticated, isAuthPage]);

  useEffect(() => {
    if (!isNotificationDrawerOpen || !isAuthenticated || isAuthPage) {
      return;
    }

    fetchNotifications();
  }, [fetchNotifications, isNotificationDrawerOpen, isAuthenticated, isAuthPage]);

  useEffect(() => {
    if (!isAuthenticated || isAuthPage) {
      return;
    }

    const intervalId = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void fetchNotifications();
    }, NOTIFICATION_REFRESH_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [fetchNotifications, isAuthenticated, isAuthPage]);

  useEffect(() => {
    if (!isAuthenticated || isAuthPage) {
      return;
    }

    const refreshOnFocus = () => {
      void fetchNotifications();
    };

    const refreshOnVisible = () => {
      if (document.visibilityState === 'visible') {
        void fetchNotifications();
      }
    };

    window.addEventListener('focus', refreshOnFocus);
    document.addEventListener('visibilitychange', refreshOnVisible);

    return () => {
      window.removeEventListener('focus', refreshOnFocus);
      document.removeEventListener('visibilitychange', refreshOnVisible);
    };
  }, [fetchNotifications, isAuthenticated, isAuthPage]);

  useEffect(() => {
    if (!isAuthenticated || isAuthPage || !('serviceWorker' in navigator)) {
      return;
    }

    const handleServiceWorkerMessage = (event: MessageEvent) => {
      if (event.data?.type === SW_MESSAGE_TYPES.PUSH_NOTIFICATION_RECEIVED) {
        void fetchNotifications();
      }
    };

    navigator.serviceWorker.addEventListener('message', handleServiceWorkerMessage);

    return () => {
      navigator.serviceWorker.removeEventListener('message', handleServiceWorkerMessage);
    };
  }, [fetchNotifications, isAuthenticated, isAuthPage]);

  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: 'var(--bg-primary)' }}>
      {/* Header - only show on non-auth pages */}
      {!isAuthPage && (
        <AppHeader 
          unreadCount={notifications.length}
          onNotificationClick={() => setIsNotificationDrawerOpen(true)}
        />
      )}

      {/* Main Content */}
      <Box sx={{ pb: isAuthPage ? 0 : 'calc(var(--app-bottom-nav-height) + 0.5rem)' }}> {/* Add padding bottom for bottom nav only on non-auth pages */}
        <Routes>
          {/* Authentication Routes */}
          <Route path="/" element={<Navigate to={isAuthenticated ? authenticatedLandingPath : ROUTES.LOGIN} replace />} />
          <Route path={ROUTES.LOGIN} element={<GuestRoute><LoginPage /></GuestRoute>} />
          {/* <Route path={ROUTES.REGISTER} element={<GuestRoute><RegisterPage /></GuestRoute>} />
          <Route path={ROUTES.FORGOT_PASSWORD} element={<GuestRoute><ForgotPasswordPage /></GuestRoute>} /> */}
          
          {/* Main App Routes */}
          <Route path={ROUTES.HOME} element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
          <Route path={ROUTES.ACTIVITY} element={<ProtectedRoute><ActivityPage /></ProtectedRoute>} />
          <Route path={ROUTES.PROFILE} element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path={ROUTES.SETTINGS} element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
          
          {/* Admin Routes */}
          <Route path={ROUTES.ADMIN} element={<AdminRoute><AdminPage /></AdminRoute>} />
          <Route path={ROUTES.ADMIN_HOME} element={<AdminRoute><AdminHomePage /></AdminRoute>} />
          <Route path={ROUTES.ADMIN_USERS} element={<AdminRoute><UserManagementPage /></AdminRoute>} />
          <Route path={ROUTES.ADMIN_SCHEDULES} element={<AdminRoute><ScheduleManagementPage /></AdminRoute>} />
          
          {/* Catch all route - redirect to login */}
          <Route path="*" element={<Navigate to={isAuthenticated ? authenticatedLandingPath : ROUTES.LOGIN} replace />} />
        </Routes>
      </Box>

      {/* Bottom Navigation - only show on non-auth pages */}
      {!isAuthPage && (
        <BottomNavBar
          value={getCurrentNavValue()}
          onChange={handleBottomNavChange}
        />
      )}

      {/* Notification Drawer - only show on non-auth pages */}
      {!isAuthPage && (
        <NotificationDrawer
          isOpen={isNotificationDrawerOpen}
          onClose={() => setIsNotificationDrawerOpen(false)}
          notifications={notifications}
        />
      )}

      <PWABadge />
      <InstallPWABanner />
    </Box>
  );
}

function App() {
  const [showSplash, setShowSplash] = useState(true);

  return (
    <ThemeProvider>
      <AuthProvider>
        {showSplash && <SplashScreen onLoadComplete={() => setShowSplash(false)} />}
        {!showSplash && (
          <BrowserRouter>
            <AppContent />
          </BrowserRouter>
        )}
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
