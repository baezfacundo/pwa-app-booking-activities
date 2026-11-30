import axios, { type AxiosInstance } from 'axios';
import { getEnvVar } from '../helpers/envHelpers';

const API_BASE_URL = getEnvVar('VITE_API_BASE_URL', '/api');

const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

export { API_BASE_URL, apiClient };