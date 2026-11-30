import {
  Drawer,
  Box,
  Typography,
  IconButton,
  Divider,
  List,
  ListItem,
} from '@mui/material';
import {
  Close,
  Notifications,
  Campaign,
  EventBusy,
} from '@mui/icons-material';
import type { NotificationDrawerProps } from '../interfaces/NotificationInterfaces';
import { NOTIFICATION_TYPES } from '../helpers/constants';

function NotificationDrawer({ isOpen, onClose, notifications }: NotificationDrawerProps) {
  const getNotificationColor = (type: string) => {
    switch (type) {
      case NOTIFICATION_TYPES.ANNOUNCEMENT: return '#ff9800';
      case NOTIFICATION_TYPES.CANCEL: return '#2196f3';
      case NOTIFICATION_TYPES.EXTRA_CLASS: return '#4caf50';
      default: return 'var(--text-muted)';
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case NOTIFICATION_TYPES.ANNOUNCEMENT: return Campaign;
      case NOTIFICATION_TYPES.CANCEL: return EventBusy;
      default: return Notifications;
    }
  };

  return (
    <Drawer
      anchor="right"
      open={isOpen}
      onClose={onClose}
      sx={{
        '& .MuiDrawer-paper': {
          width: { xs: '100%', sm: 400 },
          backgroundColor: 'var(--surface-primary)',
          borderLeft: '1px solid var(--border-primary)',
          boxShadow: 'var(--shadow-large)'
        }
      }}
    >
      <Box className="p-4">
        {/* Drawer Header */}
        <Box className="flex items-center justify-between mb-6">
          <Box className="flex items-center gap-2">
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: '12px',
                backgroundColor: 'rgba(42,77,122,0.1)',
                border: '1px solid rgba(42,77,122,0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Notifications sx={{ color: 'var(--accent-primary)', fontSize: 20 }} />
            </Box>
            <Typography 
              variant="h5" 
              sx={{
                color: 'var(--text-primary)',
                fontWeight: 'bold',
                fontSize: '1.25rem'
              }}
            >
              Notificaciones
            </Typography>
          </Box>
          <IconButton
            onClick={onClose}
            sx={{ 
              color: 'var(--text-primary)',
              backgroundColor: 'var(--surface-secondary)',
              border: '1px solid var(--border-primary)',
              width: 36,
              height: 36,
              '&:hover': { 
                color: 'var(--accent-primary)',
                backgroundColor: 'var(--surface-primary)',
                borderColor: 'var(--accent-primary)'
              }
            }}
          >
            <Close fontSize="small" />
          </IconButton>
        </Box>

        <Divider sx={{ backgroundColor: 'var(--border-primary)', mb: 3 }} />

        {/* Notifications List */}
        <List sx={{ width: '100%' }}>
          {notifications.map((notification, index) => {
            const IconComponent = getNotificationIcon(notification.type);
            return (
              <Box key={notification.id}>
                <ListItem
                  alignItems="flex-start"
                  sx={{
                    backgroundColor: 'var(--surface-secondary)',
                    borderRadius: '12px',
                    mb: 1.5,
                    border: '1px solid var(--border-primary)',
                    padding: '10px 12px',
                    gap: 1.5,
                    transition: 'all 0.3s ease',
                    '&:hover': {
                      backgroundColor: 'var(--surface-primary)',
                      borderColor: 'var(--accent-primary)',
                      transform: 'translateY(-1px)',
                      boxShadow: 'var(--shadow-medium)'
                    }
                  }}
                >
                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5, pt: 0.25 }}>
                    <IconComponent
                      sx={{
                        color: getNotificationColor(notification.type),
                        fontSize: 22,
                      }}
                    />
                    <Typography
                      variant="caption"
                      sx={{
                        color: 'var(--text-muted)',
                        fontSize: '0.65rem',
                        fontWeight: 500,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {notification.time}
                    </Typography>
                  </Box>
                  <Typography
                    variant="body2"
                    sx={{
                      color: 'var(--text-primary)',
                      fontSize: '0.875rem',
                      lineHeight: 1.4,
                      pt: 0.25,
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    {notification.message}
                  </Typography>
                </ListItem>
                {index < notifications.length - 1 && (
                  <Divider sx={{ backgroundColor: 'var(--border-primary)', my: 0.5 }} />
                )}
              </Box>
            );
          })}
        </List>

        {/* Empty state si no hay notificaciones */}
        {notifications.length === 0 && (
          <Box 
            sx={{
              textAlign: 'center',
              py: 8,
              px: 3
            }}
          >
            <Box
              sx={{
                width: 80,
                height: 80,
                borderRadius: '20px',
                backgroundColor: 'rgba(42,77,122,0.1)',
                border: '2px solid rgba(42,77,122,0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                mx: 'auto',
                mb: 3
              }}
            >
              <Notifications 
                sx={{ 
                  color: 'var(--accent-primary)', 
                  fontSize: 40
                }} 
              />
            </Box>
            <Typography 
              variant="h6" 
              sx={{
                color: 'var(--text-primary)',
                fontWeight: 600,
                mb: 1,
                fontSize: '1.1rem'
              }}
            >
              No hay notificaciones
            </Typography>
            <Typography 
              variant="body2" 
              sx={{
                color: 'var(--text-secondary)',
                lineHeight: 1.5,
                maxWidth: '280px',
                mx: 'auto'
              }}
            >
              Cuando tengas nuevas notificaciones aparecerán aquí
            </Typography>
          </Box>
        )}
      </Box>
    </Drawer>
  );
}

export default NotificationDrawer;