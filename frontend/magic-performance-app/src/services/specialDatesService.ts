import type { AdminException, CreateAdminExceptionRequest } from '../interfaces/AdminInterfaces';
import { apiService } from './apiService';

type ApiDataResponse<T> = {
  data: T;
  timestamp: string;
  version?: string;
};

class SpecialDatesService {
  async getExceptions(): Promise<AdminException[]> {
    const response = await apiService.get<ApiDataResponse<AdminException[]>>('/exceptions');
    return response.data;
  }

  async createException(payload: CreateAdminExceptionRequest): Promise<AdminException> {
    const response = await apiService.post<ApiDataResponse<AdminException>, CreateAdminExceptionRequest>('/exceptions', payload);
    return response.data;
  }

  async deleteException(exceptionId: string): Promise<void> {
    await apiService.delete<ApiDataResponse<{ id: string }>>(`/exceptions/${exceptionId}`);
  }
}

export const specialDatesService = new SpecialDatesService();

export { SpecialDatesService };