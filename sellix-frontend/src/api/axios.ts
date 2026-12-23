import axios from 'axios';
import { toast } from 'react-toastify';

export const API_ORIGIN = (import.meta.env.VITE_API_ORIGIN || 'http://localhost:3000').replace(/\/$/, '');

const instance = axios.create({
  baseURL: `${API_ORIGIN}/api`,
});

instance.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

instance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');

      toast.error('Session expired. Please log in again.');

      window.location.href = '/login';
    }

    return Promise.reject(error);
  }
);

export default instance;