import axios from 'axios';

const client = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

let csrfInitialization;

export function initializeCsrf() {
  if (!csrfInitialization) {
    csrfInitialization = client.get('/auth/csrf/').catch((error) => {
      csrfInitialization = undefined;
      throw error;
    });
  }
  return csrfInitialization;
}

client.interceptors.request.use((config) => {
  if (config.url?.startsWith('/api/')) {
    config.url = config.url.slice(4);
  }

  const method = config.method?.toUpperCase();
  if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
    const cookie = document.cookie
      .split('; ')
      .find((entry) => entry.startsWith('csrftoken='));
    if (cookie) {
      config.headers['X-CSRFToken'] = decodeURIComponent(cookie.slice('csrftoken='.length));
    }
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      window.dispatchEvent(new Event('auth:unauthorized'));
      if (!error.config?.skipLoginRedirect && window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    }
    return Promise.reject(error);
  },
);

export default client;
