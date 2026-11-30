import { apiService } from './apiService';

type ApiDataResponse<T> = {
  data: T;
  timestamp: string;
  version?: string;
};

export type ApiNotification = {
  id: string;
  date: string;
  message: string;
  createdAt: string;
  type: string;
  createdBy: string;
};

export type CreateNotificationRequest = {
  date: string;
  message: string;
  type: string;
};

class NotificationsService {
  async getNotificationsByDate(date: string): Promise<ApiNotification[]> {
    const response = await apiService.get<ApiDataResponse<ApiNotification[]>>(`/notifications/${date}`);
    return response.data;
  }

  async createNotification(payload: CreateNotificationRequest): Promise<ApiNotification> {
    const response = await apiService.post<ApiDataResponse<ApiNotification>, CreateNotificationRequest>('/notifications', payload);
    return response.data;
  }
}

export const notificationsService = new NotificationsService();

export { NotificationsService };
