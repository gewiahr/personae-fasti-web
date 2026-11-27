import React, { useState } from 'react';
import useTelegram from '@/hooks/useTelegram';
import { NotificationContext, type Notification, type NotificationType } from './useNotifications';

export const NotificationProvider: React.FC<{children: React.ReactNode}> = ({ children }) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const addNotification = (message: string, type: NotificationType, duration = 5000) => {
    const id = crypto.randomUUID();
    const newNotification = { id, message, type, duration };
    
    setNotifications(prev => [...prev, newNotification]);

    if (duration > 0) {
      setTimeout(() => {
        removeNotification(id);
      }, duration);
    }
  };

  const removeNotification = (id: string) => {
    setNotifications(prev => prev.filter(notification => notification.id !== id));
  };

  const { TMA } = useTelegram();

  return (
    <NotificationContext.Provider value={{ notifications, addNotification, removeNotification, TMA }}>
      {children}
    </NotificationContext.Provider>
  );
};
