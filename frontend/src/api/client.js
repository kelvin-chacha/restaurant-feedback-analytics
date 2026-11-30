// Axios client - reads base URL from VITE_API_URL env variable
import axios from 'axios';

const apiBaseUrl = import.meta.env.DEV
  ? `${window.location.protocol}//${window.location.hostname}:8000`
  : import.meta.env.VITE_API_URL;

const client = axios.create({
  baseURL: apiBaseUrl,
  headers: { 'Content-Type': 'application/json' },
});

// Attach token from localStorage to every request
client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Token ${token}`;
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      if (window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    }
    return Promise.reject(error);
  },
);

export default client;
