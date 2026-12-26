import axios from 'axios';
import { clearSession, getToken, saveSession } from './session';

// Define the Express backend REST API base URL using environment configs
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// The first answer may take long, because a free server sleeps while nobody uses it
const STARTUP_TIMEOUT_MS = 90000;
const NORMAL_TIMEOUT_MS = 10000;

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: STARTUP_TIMEOUT_MS,
});

// Send the login token with every request
apiClient.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// An expired or invalid session goes back to the login page
apiClient.interceptors.response.use(
  (response) => {
    apiClient.defaults.timeout = NORMAL_TIMEOUT_MS;
    return response;
  },
  (error) => {
    if (error.response?.status === 401 && !error.config.url.startsWith('/auth/')) {
      clearSession();
      window.location.assign('/login');
    }
    return Promise.reject(error);
  }
);

export const apiService = {
  // 0. Login
  login: async (email, password) => {
    const response = await apiClient.post('/auth/login', { email, password });
    saveSession(response.data);
    return response.data.user;
  },

  register: async (name, email, password) => {
    const response = await apiClient.post('/auth/register', { name, email, password });
    saveSession(response.data);
    return response.data.user;
  },

  // 1. Health check
  healthCheck: async () => {
    // 503 is a valid answer: the backend runs but has no database
    const response = await apiClient.get('/health', {
      validateStatus: (status) => status === 200 || status === 503,
    });
    return response.data;
  },

  // 2. Traffic APIs
  getCurrentTraffic: async () => {
    const response = await apiClient.get('/traffic/current');
    return response.data;
  },

  getTrafficHistory: async (limit) => {
    const response = await apiClient.get('/traffic/history', { params: { limit } });
    return response.data;
  },

  getTrafficAnalytics: async () => {
    const response = await apiClient.get('/traffic/analytics');
    return response.data;
  },

  // 3. Signal APIs
  getCurrentSignal: async () => {
    const response = await apiClient.get('/signals/current');
    return response.data;
  },

  getSignalHistory: async (limit) => {
    const response = await apiClient.get('/signals/history', { params: { limit } });
    return response.data;
  },
};
export default apiService;
