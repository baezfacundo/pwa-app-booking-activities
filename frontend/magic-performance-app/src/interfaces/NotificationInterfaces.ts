// Interfaces for Notification components
export interface Notification {
  id: string;
  message: string;
  time: string;
  icon: React.ComponentType;
  type: string;
}

export interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: Notification[];
}