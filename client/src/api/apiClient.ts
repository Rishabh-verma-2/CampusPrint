import axios from 'axios';
import {
  getAccessToken,
  getRefreshToken,
  setAuthTokens,
  clearAuthTokens,
} from '../utils/authStorage';

const apiBaseURL =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? 'https://campusprint-3agy.onrender.com/api' : '/api');

const apiClient = axios.create({
  baseURL: apiBaseURL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// Request interceptor: attach Bearer token (crucial for Safari ITP cross-origin requests)
apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Deduplicate concurrent refresh requests so refresh-token rotation never races
let refreshPromise: Promise<string | null> | null = null;

async function performTokenRefresh(): Promise<string | null> {
  if (!refreshPromise) {
    const refreshEndpoint = apiBaseURL.endsWith('/api')
      ? `${apiBaseURL}/auth/refresh`
      : `${apiBaseURL}/api/auth/refresh`;
    const refreshToken = getRefreshToken();

    refreshPromise = axios
      .post<{ data?: { accessToken?: string; refreshToken?: string } }>(
        refreshEndpoint,
        refreshToken ? { refreshToken } : {},
        { withCredentials: true }
      )
      .then((res) => {
        const tokens = res.data?.data;
        if (tokens?.accessToken || tokens?.refreshToken) {
          setAuthTokens(tokens);
        }
        return tokens?.accessToken ?? getAccessToken();
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

// Response interceptor: handle token expiry
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Do not attempt refresh on login/session/refresh endpoints or if already retried
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/student-session') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      originalRequest._retry = true;
      try {
        const newAccessToken = await performTokenRefresh();
        if (newAccessToken) {
          originalRequest.headers = originalRequest.headers ?? {};
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        }
        return apiClient(originalRequest);
      } catch {
        clearAuthTokens();
        return Promise.reject(error);
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;
