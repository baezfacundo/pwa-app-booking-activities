import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { Box, Typography, Card, CardContent, TextField, Button } from "@mui/material";
import {
  Person,
  Schedule,
  AdminPanelSettings,
  ArrowForward,
  Group,
  CalendarToday,
  Notifications,
  Send,
} from "@mui/icons-material";
import PageHeroHeader, { PageHeroIcon } from '../components/PageHeroHeader';
import { ROUTES, LogType, NOTIFICATION_TYPES } from "../helpers/constants";
import { formatDateAsLocalIso } from '../helpers/dayUtils';
import { consoleLog } from "../helpers/consoleLogger";
import AppPageScaffold from '../components/AppPageScaffold';
import { useToastNotification } from '../hooks/useToastNotification';
import { useAuth } from '../context/AuthContext';
import { notificationsService } from '../services/notificationsService';

function AdminPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notificationMessage, setNotificationMessage] = useState("");
  const { toast, showError, showSuccess, hideToast } = useToastNotification();

  const handleNavigateToUsers = () => {
    navigate(ROUTES.ADMIN_USERS);
  };

  const handleNavigateToSchedule = () => {
    navigate(ROUTES.ADMIN_SCHEDULES);
  };

  const handleSendNotification = async () => {
    const trimmedMessage = notificationMessage.trim();

    if (!trimmedMessage) {
      showError("Por favor, ingrese un mensaje para la notificación");
      return;
    }

    try {
      await notificationsService.createNotification({
        date: formatDateAsLocalIso(new Date()),
        message: trimmedMessage,
        type: NOTIFICATION_TYPES.ANNOUNCEMENT,
      });

      setNotificationMessage("");
      showSuccess("¡Notificación enviada exitosamente!");
    } catch (error) {
      consoleLog(LogType.ERROR, "Error sending notification", error);
      showError("Error al enviar la notificación");
    }
  };

  return (
    <AppPageScaffold
      cardSx={{ padding: 3 }}
      toast={toast}
      onToastClose={hideToast}
    >
          <PageHeroHeader
            hero={(
              <PageHeroIcon
                sx={{
                  borderRadius: 'var(--radius-xl)',
                  bgcolor: 'var(--bg-overlay-medium)',
                  border: '0.125rem solid var(--bg-overlay-strong)',
                  boxShadow: 'var(--shadow-medium)',
                }}
              >
                <AdminPanelSettings
                  sx={{
                    fontSize: { xs: 32, sm: 36, lg: 34 },
                    color: '#60a5fa',
                  }}
                />
              </PageHeroIcon>
            )}
            title="Panel de Administración"
            subtitle={user
              ? `Centro de control de ${user.firstName} para gestionar usuarios y configuraciones del sistema`
              : 'Centro de control para gestionar usuarios y configuraciones del sistema'}
          />

          {/* Dashboard Cards */}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
              gap: 4,
              mb: 4,
            }}
          >
            
            {/* User Management Card */}
            <Card
              className="app-dashboard-card"
              onClick={handleNavigateToUsers}
              sx={{
                backgroundColor: "var(--surface-primary)",
                border: "0.0625rem solid var(--border-primary)",
                borderRadius: "20px",
                boxShadow: "var(--shadow-soft)",
                transition: "all 0.3s ease",
                cursor: "pointer",
                minHeight: "100%",
                "&:hover": {
                  transform: "translateY(-4px)",
                  boxShadow: "var(--shadow-medium)",
                  borderColor: "var(--accent-primary)",
                },
              }}
            >
              <CardContent
                sx={{
                  p: { xs: 3, sm: 4 },
                  minHeight: "100%",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <Box sx={{ display: "flex", alignItems: "center", mb: 3 }}>
                  <Box
                    sx={{
                      width: 60,
                      height: 60,
                      borderRadius: "16px",
                      bgcolor: "rgba(42,77,122,0.1)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      mr: 2,
                    }}
                  >
                    <Person sx={{ fontSize: 32, color: "#60a5fa" }} />
                  </Box>
                  <ArrowForward
                    sx={{ color: "var(--text-secondary)", ml: "auto" }}
                  />
                </Box>

                <Typography
                  variant="h5"
                  sx={{
                    color: "var(--text-primary)",
                    fontWeight: "bold",
                    mb: 2,
                  }}
                >
                  Gestión de Usuarios
                </Typography>

                <Typography
                  variant="body1"
                  sx={{
                    color: "var(--text-secondary)",
                    mb: 3,
                    lineHeight: 1.6,
                    flex: 1,
                  }}
                >
                  Administra los usuarios del sistema, configura sus horarios
                  predeterminados y gestiona permisos de acceso.
                </Typography>

                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <Group sx={{ color: "#60a5fa", fontSize: "1.2rem" }} />
                  <Typography
                    variant="body2"
                    sx={{
                      color: "#60a5fa",
                      fontWeight: 600,
                    }}
                  >
                    Ir a Gestión de Usuarios
                  </Typography>
                </Box>
              </CardContent>
            </Card>

            {/* Schedule Management Card */}
            <Card
              className="app-dashboard-card"
              onClick={handleNavigateToSchedule}
              sx={{
                backgroundColor: "var(--surface-primary)",
                border: "1px solid var(--border-primary)",
                borderRadius: "20px",
                boxShadow: "var(--shadow-soft)",
                transition: "all 0.3s ease",
                cursor: "pointer",
                minHeight: "100%",
                "&:hover": {
                  transform: "translateY(-4px)",
                  boxShadow: "var(--shadow-medium)",
                  borderColor: "var(--accent-primary)",
                },
              }}
            >
              <CardContent
                sx={{
                  p: { xs: 3, sm: 4 },
                  minHeight: "100%",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <Box sx={{ display: "flex", alignItems: "center", mb: 3 }}>
                  <Box
                    sx={{
                      width: 60,
                      height: 60,
                      borderRadius: "16px",
                      bgcolor: "rgba(42,77,122,0.1)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      mr: 2,
                    }}
                  >
                    <Schedule sx={{ fontSize: 32, color: "#60a5fa" }} />
                  </Box>
                  <ArrowForward
                    sx={{ color: "var(--text-secondary)", ml: "auto" }}
                  />
                </Box>

                <Typography
                  variant="h5"
                  sx={{
                    color: "var(--text-primary)",
                    fontWeight: "bold",
                    mb: 2,
                  }}
                >
                  Gestión de Horarios
                </Typography>

                <Typography
                  variant="body1"
                  sx={{
                    color: "var(--text-secondary)",
                    mb: 3,
                    lineHeight: 1.6,
                    flex: 1,
                  }}
                >
                  Configura los días de clase disponibles y administra los
                  horarios de entrenamiento para el sistema de reservas.
                </Typography>

                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <CalendarToday
                    sx={{ color: "#60a5fa", fontSize: "1.2rem" }}
                  />
                  <Typography
                    variant="body2"
                    sx={{
                      color: "#60a5fa",
                      fontWeight: 600,
                    }}
                  >
                    Ir a Gestión de Horarios
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          </Box>

          {/* Notifications Section */}
          <Box sx={{ mt: 4 }}>
            <Card
              sx={{
                backgroundColor: "var(--surface-primary)",
                border: "1px solid var(--border-primary)",
                borderRadius: "20px",
                boxShadow: "var(--shadow-soft)",
              }}
            >
              <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
                <Box sx={{ display: "flex", alignItems: "center", mb: 3 }}>
                  <Box
                    sx={{
                      width: 60,
                      height: 60,
                      borderRadius: "16px",
                      bgcolor: "rgba(42,77,122,0.1)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      mr: 2,
                    }}
                  >
                    <Notifications sx={{ fontSize: 32, color: "#60a5fa" }} />
                  </Box>
                  <Box>
                    <Typography
                      variant="h5"
                      sx={{
                        color: "var(--text-primary)",
                        fontWeight: "bold",
                        mb: 0.5,
                      }}
                    >
                      Enviar Notificación a Todos los Usuarios
                    </Typography>
                    <Typography
                      variant="body2"
                      sx={{
                        color: "var(--text-secondary)",
                      }}
                    >
                      Envía un mensaje de notificación a todos los usuarios del sistema
                    </Typography>
                  </Box>
                </Box>

                <TextField
                  fullWidth
                  id="admin-notificationMessage"
                  name="notificationMessage"
                  multiline
                  rows={4}
                  label="Mensaje de notificación"
                  placeholder="Escribe tu mensaje aquí..."
                  value={notificationMessage}
                  onChange={(e) => setNotificationMessage(e.target.value)}
                  sx={{
                    mb: 3,
                    '& .MuiOutlinedInput-root': {
                      backgroundColor: "var(--surface-secondary)",
                      borderRadius: "12px",
                      '& fieldset': {
                        borderColor: "var(--border-primary)",
                      },
                      '&:hover fieldset': {
                        borderColor: "var(--accent-primary)",
                      },
                      '&.Mui-focused fieldset': {
                        borderColor: "var(--accent-primary)",
                      },
                    },
                    '& .MuiOutlinedInput-input': {
                      color: "var(--text-primary)",
                    },
                  }}
                />

                <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
                  <Button
                    variant="contained"
                    startIcon={<Send />}
                    onClick={handleSendNotification}
                    sx={{
                      backgroundColor: "#60a5fa",
                      color: "#000",
                      fontWeight: 600,
                      textTransform: "none",
                      borderRadius: "12px",
                      px: 4,
                      py: 1.5,
                      boxShadow: "var(--shadow-medium)",
                      "&:hover": {
                        backgroundColor: "#3b82f6",
                        transform: "translateY(-2px)",
                        boxShadow: "var(--shadow-large)",
                      },
                      transition: "all 0.3s ease",
                    }}
                  >
                    Enviar Notificación
                  </Button>
                </Box>
              </CardContent>
            </Card>
          </Box>
    </AppPageScaffold>
  );
}

export default AdminPage;
