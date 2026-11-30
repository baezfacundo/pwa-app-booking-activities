import {
  type AxiosRequestConfig,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
  AxiosError,
} from "axios";

import { authService } from "./authService";
import { API_BASE_URL, apiClient } from './httpClient';

// Flag to prevent multiple concurrent refresh attempts
let isRefreshing = false;
// Queue of requests waiting for token refresh
let failedQueue: Array<{
  resolve: (value?: unknown) => void;
  reject: (error?: unknown) => void;
}> = [];

const processQueue = (error: Error | null = null) => {
  failedQueue.forEach(promise => {
    if (error) {
      promise.reject(error);
    } else {
      promise.resolve();
    }
  });
  
  failedQueue = [];
};

// Request interceptor - no longer needed for token management (using httpOnly cookies)
// But keep it for other potential request modifications
apiClient.interceptors.request.use(
  (config) => {
    // Cookies are automatically sent by the browser with withCredentials: true
    // No need to manually add Authorization header
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    
    // Handle 401 errors with token refresh
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      // Avoid refresh loop for refresh and login endpoints
      const url = originalRequest.url || '';
      // Normalize to a pathname so matching works regardless of baseURL or absolute URL
      let pathname = url;
      try {
        pathname = new URL(url, API_BASE_URL).pathname;
      } catch {
        // If URL construction fails, fall back to the raw url string
      }
      const isRefreshEndpoint = pathname.includes('/auth/refresh');
      const isLoginEndpoint = pathname.includes('/users/login');
      
      if (isLoginEndpoint) {
        return Promise.reject(error);
      }

      if (isRefreshEndpoint) {
        // Clear token and redirect to login
        authService.logout();
        window.location.href = '/login';
        return Promise.reject(error);
      }
      
      // Mark this request as retried to avoid infinite loops
      originalRequest._retry = true;
      
      if (isRefreshing) {
        // If already refreshing, queue this request
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then(() => {
            // Retry the original request after refresh completes
            return apiClient(originalRequest);
          })
          .catch(err => {
            return Promise.reject(err);
          });
      }
      
      isRefreshing = true;
      
      try {
        // Attempt to refresh the token
        await apiClient.post('/auth/refresh');
        
        // Process queued requests
        processQueue();
        
        // Retry the original request
        return apiClient(originalRequest);
      } catch (refreshError) {
        // Refresh failed, clear token and redirect to login
        console.error('Token refresh failed:', refreshError);
        processQueue(refreshError as Error);
        authService.logout();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }
    
    return Promise.reject(error);
  }
);

// API Service class
class ApiService {
  // GET request
  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await apiClient.get<T>(url, config);
    return response.data;
  }

  // POST request
  async post<T, D = unknown>(url: string, data?: D, config?: AxiosRequestConfig): Promise<T> {
    const response = await apiClient.post<T>(url, data, config);
    return response.data;
  }

  // PUT request
  async put<T, D = unknown>(url: string, data?: D, config?: AxiosRequestConfig): Promise<T> {
    const response = await apiClient.put<T>(url, data, config);
    return response.data;
  }

  // PATCH request
  async patch<T, D = unknown>(url: string, data?: D, config?: AxiosRequestConfig): Promise<T> {
    const response = await apiClient.patch<T>(url, data, config);
    return response.data;
  }

  // DELETE request
  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await apiClient.delete<T>(url, config);
    return response.data;
  }
}

// Export singleton instance
export const apiService = new ApiService();

// Export axios instance for TanStack Query integration
export { apiClient };

// Export types for better TypeScript support
export type { AxiosRequestConfig, AxiosResponse };