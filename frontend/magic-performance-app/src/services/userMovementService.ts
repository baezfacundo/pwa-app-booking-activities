import { apiService } from './apiService';

type ApiDataResponse<T> = {
  data: T;
  timestamp: string;
  version?: string;
};

export interface CreateUserMovementRequest {
  userId: string;
  movementType: string;
  fromSlot: string;
}

export interface UserMovement {
  id: string;
  userId: string;
  movementType: string;
  fromSlot: string;
  createdAt: string;
}

class UserMovementService {
  private readonly baseUrl = '/user-movements';

  async createUserMovement(payload: CreateUserMovementRequest): Promise<UserMovement> {
    const response = await apiService.post<ApiDataResponse<UserMovement>, CreateUserMovementRequest>(this.baseUrl, payload);
    return response.data;
  }
}

export const userMovementService = new UserMovementService();

export { UserMovementService };