import axios from 'axios';

const getBaseUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl && typeof envUrl === 'string' && envUrl.trim()) {
    const trimmed = envUrl.trim().replace(/\/$/, '');
    return trimmed.endsWith('/api') ? `${trimmed}/developer` : `${trimmed}/api/developer`;
  }
  return '/api/developer';
};

function getCookie(name) {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(new RegExp(`(^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[2]) : '';
}

const devApi = axios.create({
  baseURL: getBaseUrl(),
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

devApi.interceptors.request.use((config) => {
  const method = (config.method || 'get').toUpperCase();
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const csrf = getCookie('dev_csrf') || sessionStorage.getItem('dev_csrf') || '';
    if (csrf) {
      config.headers['X-Dev-CSRF'] = csrf;
    }
  }
  return config;
});

export function getDevStreamUrl(pathWithQuery) {
  return `${getBaseUrl()}${pathWithQuery}`;
}

export default devApi;
