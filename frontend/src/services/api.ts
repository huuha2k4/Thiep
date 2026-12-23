import axios, { type InternalAxiosRequestConfig } from 'axios';

const options = {
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  withCredentials: true,
  timeout: 12_000,
};

export const authApi = axios.create({ ...options, headers: { 'X-Thiep-Request': '1' } });
export const privateApi = axios.create(options);

type RetriedRequest = InternalAxiosRequestConfig & { retried?: boolean };

export function configurePrivateApi(getToken: () => string | null, refresh: () => Promise<string | null>) {
  privateApi.interceptors.request.use((request) => {
    const token = getToken();
    if (token) request.headers.set('Authorization', 'Bearer ' + token);
    return request;
  });

  privateApi.interceptors.response.use((response) => response, async (error: unknown) => {
    if (!axios.isAxiosError(error) || error.response?.status !== 401 || !error.config) throw error;
    const request: RetriedRequest = error.config;
    if (request.retried) throw error;

    const latest = getToken();
    const token = latest && request.headers.get('Authorization') !== 'Bearer ' + latest
      ? latest : await refresh();
    if (!token) throw error;
    request.retried = true;
    return privateApi.request(request);
  });
}
